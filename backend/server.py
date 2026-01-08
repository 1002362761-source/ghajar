from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import asyncio
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone
import bcrypt
import jwt
from io import BytesIO
import base64
import qrcode
import resend
import json

# Twilio for WhatsApp
from twilio.rest import Client as TwilioClient

# For Push Notifications
from pywebpush import webpush, WebPushException

# For Excel export
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'ghajar-council-secret-key-2026')
JWT_ALGORITHM = 'HS256'

# Resend Email Configuration
RESEND_API_KEY = os.environ.get('RESEND_API_KEY', '')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')
if RESEND_API_KEY:
    resend.api_key = RESEND_API_KEY

# Twilio WhatsApp Configuration
TWILIO_ACCOUNT_SID = os.environ.get('TWILIO_ACCOUNT_SID', '')
TWILIO_AUTH_TOKEN = os.environ.get('TWILIO_AUTH_TOKEN', '')
TWILIO_WHATSAPP_NUMBER = os.environ.get('TWILIO_WHATSAPP_NUMBER', '')
twilio_client = None
if TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN:
    twilio_client = TwilioClient(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

# Push Notification VAPID Keys
VAPID_PUBLIC_KEY = os.environ.get('VAPID_PUBLIC_KEY', '')
VAPID_PRIVATE_KEY = os.environ.get('VAPID_PRIVATE_KEY', '')
VAPID_CLAIMS = {"sub": "mailto:admin@ghajar-council.local"}

# Create the main app
app = FastAPI(title="Ghajar Council Certificate System")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

security = HTTPBearer()

# ============== MODELS ==============

class UserBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    id_number: str  # תעודת זהות
    full_name: str
    phone: str
    email: Optional[str] = None
    birth_year: int
    address: str = ""
    residence_start_date: str  # תאריך תחילת מגורים
    residence_end_date: Optional[str] = None  # תאריך עזיבה או None ל"עד בכלל"
    role: str = "resident"  # resident, clerk, admin
    is_verified: bool = False
    is_approved: bool = False  # New: requires clerk/admin approval
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    id_number: str
    full_name: str
    phone: str
    email: Optional[str] = None
    birth_year: int
    address: str = ""
    residence_start_date: str
    residence_end_date: Optional[str] = None
    password: str

class UserLogin(BaseModel):
    id_number: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    id_number: str
    full_name: str
    phone: str
    email: Optional[str] = None
    birth_year: int
    address: str
    residence_start_date: str
    residence_end_date: Optional[str] = None
    role: str
    is_verified: bool

class EmployeeCreate(BaseModel):
    id_number: str
    full_name: str
    phone: str
    email: Optional[str] = None
    password: str
    role: str = "clerk"  # clerk or admin

class CertificateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    resident_id: str
    resident_name: str
    resident_id_number: str
    resident_address: str
    resident_birth_year: int
    residence_start_date: str
    residence_end_date: Optional[str] = None
    status: str = "pending"  # pending, approved, rejected
    # Verification checkboxes
    arnona_verified: bool = False
    id_card_verified: bool = False
    children_education_verified: bool = False
    rent_contract_verified: bool = False
    water_bill_verified: bool = False
    electricity_bill_verified: bool = False
    other_verified: bool = False
    other_details: str = ""
    # Processing info
    processed_by: Optional[str] = None
    processed_by_name: Optional[str] = None
    processed_at: Optional[str] = None
    certificate_number: Optional[str] = None
    rejection_reason: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CertificateRequestCreate(BaseModel):
    purpose: str = "אישור תושבות לצורכי מס"

class ProcessRequest(BaseModel):
    arnona_verified: bool = False
    id_card_verified: bool = False
    children_education_verified: bool = False
    rent_contract_verified: bool = False
    water_bill_verified: bool = False
    electricity_bill_verified: bool = False
    other_verified: bool = False
    other_details: str = ""
    status: str = "approved"  # approved or rejected
    rejection_reason: Optional[str] = None
    # Allow clerk to modify residence dates
    residence_start_date: Optional[str] = None
    residence_end_date: Optional[str] = None

# ============== AUTH HELPERS ==============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc).timestamp() + (24 * 60 * 60)  # 24 hours
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="משתמש לא נמצא")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="טוקן פג תוקף")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="טוקן לא תקין")

async def require_clerk_or_admin(user: dict = Depends(get_current_user)):
    if user["role"] not in ["clerk", "admin"]:
        raise HTTPException(status_code=403, detail="הרשאות לא מספיקות")
    return user

async def require_admin(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="נדרשות הרשאות מנהל")
    return user

# ============== SEQUENCE HELPER ==============

async def get_next_certificate_number():
    current_year = datetime.now().year
    counter = await db.sequences.find_one_and_update(
        {"year": current_year},
        {"$inc": {"count": 1}},
        upsert=True,
        return_document=True,
        projection={"_id": 0}
    )
    return f"{counter['count']}/{current_year}"

# ============== AUTH ROUTES ==============

@api_router.post("/auth/register")
async def register(data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"id_number": data.id_number})
    if existing:
        raise HTTPException(status_code=400, detail="משתמש עם תעודת זהות זו כבר קיים")
    
    user = UserBase(
        id_number=data.id_number,
        full_name=data.full_name,
        phone=data.phone,
        email=data.email,
        birth_year=data.birth_year,
        address=data.address,
        residence_start_date=data.residence_start_date,
        residence_end_date=data.residence_end_date,
        is_approved=False  # Residents need approval
    )
    
    user_dict = user.model_dump()
    user_dict["password_hash"] = hash_password(data.password)
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    
    await db.users.insert_one(user_dict)
    
    # Mock WhatsApp verification code
    verification_code = "123456"  # In production, send via WhatsApp
    
    return {
        "message": "נרשמת בהצלחה! הרישום שלך ממתין לאישור מהמועצה. תקבל הודעה כאשר הרישום יאושר.",
        "verification_code": verification_code,  # Remove in production
        "user_id": user.id,
        "pending_approval": True
    }

@api_router.post("/auth/verify")
async def verify_user(user_id: str, code: str):
    # Mock verification - in production verify actual code
    if code == "123456":
        await db.users.update_one(
            {"id": user_id},
            {"$set": {"is_verified": True}}
        )
        return {"message": "האימות הושלם בהצלחה"}
    raise HTTPException(status_code=400, detail="קוד אימות שגוי")

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"id_number": data.id_number}, {"_id": 0})
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="תעודת זהות או סיסמה שגויים")
    
    # Check if resident is approved
    if user["role"] == "resident" and not user.get("is_approved", False):
        raise HTTPException(
            status_code=403, 
            detail="הרישום שלך עדיין ממתין לאישור מהמועצה. תקבל הודעה כאשר הרישום יאושר."
        )
    
    token = create_token(user["id"], user["role"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "id_number": user["id_number"],
            "full_name": user["full_name"],
            "role": user["role"],
            "is_verified": user["is_verified"],
            "is_approved": user.get("is_approved", True)
        }
    }

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {
        "id": user["id"],
        "id_number": user["id_number"],
        "full_name": user["full_name"],
        "phone": user["phone"],
        "email": user.get("email"),
        "birth_year": user["birth_year"],
        "address": user["address"],
        "residence_start_date": user["residence_start_date"],
        "residence_end_date": user.get("residence_end_date"),
        "role": user["role"],
        "is_verified": user["is_verified"]
    }

# ============== RESIDENT ROUTES ==============

@api_router.post("/requests")
async def create_request(data: CertificateRequestCreate, user: dict = Depends(get_current_user)):
    if user["role"] != "resident":
        raise HTTPException(status_code=403, detail="רק תושבים יכולים לבקש אישור")
    
    # Check for pending requests
    pending = await db.requests.find_one({
        "resident_id": user["id"],
        "status": "pending"
    })
    if pending:
        raise HTTPException(status_code=400, detail="יש לך כבר בקשה ממתינה")
    
    request = CertificateRequest(
        resident_id=user["id"],
        resident_name=user["full_name"],
        resident_id_number=user["id_number"],
        resident_address=user["address"],
        resident_birth_year=user["birth_year"],
        residence_start_date=user["residence_start_date"],
        residence_end_date=user.get("residence_end_date")
    )
    
    request_dict = request.model_dump()
    request_dict["created_at"] = request_dict["created_at"].isoformat()
    
    await db.requests.insert_one(request_dict)
    
    return {"message": "הבקשה נשלחה בהצלחה", "request_id": request.id}

@api_router.get("/requests/my")
async def get_my_requests(user: dict = Depends(get_current_user)):
    requests = await db.requests.find(
        {"resident_id": user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return requests

# ============== CLERK ROUTES ==============

@api_router.get("/requests/pending")
async def get_pending_requests(user: dict = Depends(require_clerk_or_admin)):
    requests = await db.requests.find(
        {"status": "pending"},
        {"_id": 0}
    ).sort("created_at", 1).to_list(100)
    return requests

@api_router.get("/requests/processed-by-me")
async def get_my_processed_requests(user: dict = Depends(require_clerk_or_admin)):
    requests = await db.requests.find(
        {"processed_by": user["id"]},
        {"_id": 0}
    ).sort("processed_at", -1).to_list(100)
    return requests

@api_router.put("/requests/{request_id}/process")
async def process_request(request_id: str, data: ProcessRequest, user: dict = Depends(require_clerk_or_admin)):
    request = await db.requests.find_one({"id": request_id})
    if not request:
        raise HTTPException(status_code=404, detail="בקשה לא נמצאה")
    
    if request["status"] != "pending":
        raise HTTPException(status_code=400, detail="בקשה זו כבר טופלה")
    
    # Use provided dates or keep original
    final_start_date = data.residence_start_date or request["residence_start_date"]
    final_end_date = data.residence_end_date if data.residence_end_date is not None else request.get("residence_end_date")
    
    update_data = {
        "arnona_verified": data.arnona_verified,
        "id_card_verified": data.id_card_verified,
        "children_education_verified": data.children_education_verified,
        "rent_contract_verified": data.rent_contract_verified,
        "water_bill_verified": data.water_bill_verified,
        "electricity_bill_verified": data.electricity_bill_verified,
        "other_verified": data.other_verified,
        "other_details": data.other_details,
        "status": data.status,
        "processed_by": user["id"],
        "processed_by_name": user["full_name"],
        "processed_at": datetime.now(timezone.utc).isoformat(),
        "residence_start_date": final_start_date,
        "residence_end_date": final_end_date
    }
    
    if data.status == "approved":
        update_data["certificate_number"] = await get_next_certificate_number()
        
        # Save verification settings for this resident for future use
        await db.resident_settings.update_one(
            {"resident_id": request["resident_id"]},
            {"$set": {
                "arnona_verified": data.arnona_verified,
                "id_card_verified": data.id_card_verified,
                "children_education_verified": data.children_education_verified,
                "rent_contract_verified": data.rent_contract_verified,
                "water_bill_verified": data.water_bill_verified,
                "electricity_bill_verified": data.electricity_bill_verified,
                "other_verified": data.other_verified,
                "other_details": data.other_details,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }},
            upsert=True
        )
        
    elif data.status == "rejected":
        update_data["rejection_reason"] = data.rejection_reason
    
    await db.requests.update_one(
        {"id": request_id},
        {"$set": update_data}
    )
    
    # Send email notification if approved
    email_sent = False
    if data.status == "approved":
        # Get updated request data for email
        updated_request = await db.requests.find_one({"id": request_id}, {"_id": 0})
        if updated_request:
            email_sent = await send_certificate_approval_email(updated_request)
    
    if data.status == "approved":
        message = f"האישור שלך מוכן! מספר אישור: {update_data.get('certificate_number')}"
    else:
        message = f"הבקשה נדחתה. סיבה: {data.rejection_reason}"
    
    return {
        "message": "הבקשה עודכנה בהצלחה", 
        "notification": message,
        "email_sent": email_sent,
        "certificate_number": update_data.get("certificate_number")
    }

# Get saved verification settings for a resident
@api_router.get("/resident/{resident_id}/settings")
async def get_resident_settings(resident_id: str, user: dict = Depends(require_clerk_or_admin)):
    settings = await db.resident_settings.find_one({"resident_id": resident_id}, {"_id": 0})
    return settings or {}

# ============== ADMIN ROUTES ==============

@api_router.post("/admin/employees")
async def create_employee(data: EmployeeCreate, user: dict = Depends(require_admin)):
    existing = await db.users.find_one({"id_number": data.id_number})
    if existing:
        raise HTTPException(status_code=400, detail="עובד עם תעודת זהות זו כבר קיים")
    
    employee = UserBase(
        id_number=data.id_number,
        full_name=data.full_name,
        phone=data.phone,
        email=data.email,
        birth_year=0,
        residence_start_date="",
        role=data.role,
        is_verified=True
    )
    
    employee_dict = employee.model_dump()
    employee_dict["password_hash"] = hash_password(data.password)
    employee_dict["created_at"] = employee_dict["created_at"].isoformat()
    
    await db.users.insert_one(employee_dict)
    
    return {"message": "העובד נוסף בהצלחה", "employee_id": employee.id}

@api_router.get("/admin/employees")
async def get_employees(user: dict = Depends(require_admin)):
    employees = await db.users.find(
        {"role": {"$in": ["clerk", "admin"]}},
        {"_id": 0, "password_hash": 0}
    ).to_list(100)
    return employees

@api_router.delete("/admin/employees/{employee_id}")
async def delete_employee(employee_id: str, user: dict = Depends(require_admin)):
    if employee_id == user["id"]:
        raise HTTPException(status_code=400, detail="אי אפשר למחוק את עצמך")
    
    result = await db.users.delete_one({"id": employee_id, "role": {"$in": ["clerk", "admin"]}})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="עובד לא נמצא")
    
    return {"message": "העובד הוסר בהצלחה"}

class EmployeeUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    password: Optional[str] = None

@api_router.put("/admin/employees/{employee_id}")
async def update_employee(employee_id: str, data: EmployeeUpdate, user: dict = Depends(require_admin)):
    """Update employee details"""
    employee = await db.users.find_one({"id": employee_id, "role": {"$in": ["clerk", "admin"]}})
    if not employee:
        raise HTTPException(status_code=404, detail="עובד לא נמצא")
    
    update_data = {}
    if data.full_name:
        update_data["full_name"] = data.full_name
    if data.phone:
        update_data["phone"] = data.phone
    if data.email is not None:
        update_data["email"] = data.email
    if data.role and data.role in ["clerk", "admin"]:
        if employee_id == user["id"] and data.role != "admin":
            raise HTTPException(status_code=400, detail="אי אפשר לשנות את התפקיד של עצמך")
        update_data["role"] = data.role
    if data.password:
        update_data["password_hash"] = hash_password(data.password)
    
    if update_data:
        await db.users.update_one({"id": employee_id}, {"$set": update_data})
    
    return {"message": "פרטי העובד עודכנו בהצלחה"}

@api_router.delete("/admin/certificates/{certificate_id}")
async def delete_certificate(certificate_id: str, user: dict = Depends(require_admin)):
    """Delete an issued certificate"""
    certificate = await db.requests.find_one({"id": certificate_id, "status": "approved"})
    if not certificate:
        raise HTTPException(status_code=404, detail="אישור לא נמצא")
    
    # Delete the certificate/request
    await db.requests.delete_one({"id": certificate_id})
    
    return {"message": f"אישור מספר {certificate.get('certificate_number', '')} נמחק בהצלחה"}

@api_router.get("/admin/all-certificates")
async def get_all_certificates(user: dict = Depends(require_admin)):
    certificates = await db.requests.find(
        {"status": "approved"},
        {"_id": 0}
    ).sort("processed_at", -1).to_list(500)
    return certificates

@api_router.get("/admin/stats")
async def get_stats(user: dict = Depends(require_admin)):
    total_requests = await db.requests.count_documents({})
    pending = await db.requests.count_documents({"status": "pending"})
    approved = await db.requests.count_documents({"status": "approved"})
    rejected = await db.requests.count_documents({"status": "rejected"})
    total_residents = await db.users.count_documents({"role": "resident"})
    total_employees = await db.users.count_documents({"role": {"$in": ["clerk", "admin"]}})
    pending_registrations = await db.users.count_documents({"role": "resident", "is_approved": False})
    
    return {
        "total_requests": total_requests,
        "pending": pending,
        "approved": approved,
        "rejected": rejected,
        "total_residents": total_residents,
        "total_employees": total_employees,
        "pending_registrations": pending_registrations
    }

# ============== REGISTRATION APPROVAL ==============

@api_router.get("/admin/pending-registrations")
async def get_pending_registrations(user: dict = Depends(require_clerk_or_admin)):
    """Get all pending resident registrations"""
    registrations = await db.users.find(
        {"role": "resident", "is_approved": False},
        {"_id": 0, "password_hash": 0}
    ).sort("created_at", -1).to_list(500)
    return registrations

@api_router.post("/admin/registrations/{user_id}/approve")
async def approve_registration(user_id: str, user: dict = Depends(require_clerk_or_admin)):
    """Approve a resident registration"""
    resident = await db.users.find_one({"id": user_id, "role": "resident"}, {"_id": 0})
    if not resident:
        raise HTTPException(status_code=404, detail="תושב לא נמצא")
    
    if resident.get("is_approved"):
        raise HTTPException(status_code=400, detail="תושב זה כבר מאושר")
    
    await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "is_approved": True,
            "approved_by": user["id"],
            "approved_by_name": user["full_name"],
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Send email notification
    if resident.get("email"):
        subject = "הרישום שלך אושר - מועצה מקומית כפר ע'ג'ר"
        html_content = f"""
        <!DOCTYPE html>
        <html dir="rtl" lang="he">
        <head><meta charset="UTF-8"></head>
        <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 20px;">
            <div style="max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
                <h2 style="color: #0f766e;">מועצה מקומית כפר ע'ג'ר</h2>
                <h3>הרישום שלך אושר!</h3>
                <p>שלום {resident['full_name']},</p>
                <p>אנו שמחים להודיע לך שהרישום שלך למערכת אושר בהצלחה.</p>
                <p>כעת תוכל להתחבר למערכת ולהגיש בקשות לאישורי תושבות.</p>
                <div style="background: #f0fdf9; border: 1px solid #0f766e; border-radius: 4px; padding: 15px; margin: 20px 0;">
                    <p><strong>אושר על ידי:</strong> {user['full_name']}</p>
                    <p><strong>תאריך אישור:</strong> {datetime.now().strftime('%d/%m/%Y')}</p>
                </div>
                <hr style="border-color: #e5e7eb;">
                <p style="font-size: 12px; color: #666;">מועצה מקומית כפר ע'ג'ר | רמת הגולן</p>
            </div>
        </body>
        </html>
        """
        await send_email_notification(resident["email"], subject, html_content)
    
    return {"message": f"הרישום של {resident['full_name']} אושר בהצלחה"}

class RejectRegistrationData(BaseModel):
    reason: str

@api_router.post("/admin/registrations/{user_id}/reject")
async def reject_registration(user_id: str, data: RejectRegistrationData, user: dict = Depends(require_clerk_or_admin)):
    """Reject a resident registration"""
    resident = await db.users.find_one({"id": user_id, "role": "resident"}, {"_id": 0})
    if not resident:
        raise HTTPException(status_code=404, detail="תושב לא נמצא")
    
    # Send rejection email before deleting
    if resident.get("email"):
        subject = "הרישום שלך נדחה - מועצה מקומית כפר ע'ג'ר"
        html_content = f"""
        <!DOCTYPE html>
        <html dir="rtl" lang="he">
        <head><meta charset="UTF-8"></head>
        <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 20px;">
            <div style="max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
                <h2 style="color: #dc2626;">מועצה מקומית כפר ע'ג'ר</h2>
                <h3>הרישום שלך נדחה</h3>
                <p>שלום {resident['full_name']},</p>
                <p>לצערנו, בקשת הרישום שלך למערכת נדחתה.</p>
                <div style="background: #fef2f2; border: 1px solid #dc2626; border-radius: 4px; padding: 15px; margin: 20px 0;">
                    <p><strong>סיבת הדחייה:</strong> {data.reason}</p>
                </div>
                <p>ניתן ליצור קשר עם המועצה לבירור נוסף.</p>
                <hr style="border-color: #e5e7eb;">
                <p style="font-size: 12px; color: #666;">מועצה מקומית כפר ע'ג'ר | רמת הגולן</p>
            </div>
        </body>
        </html>
        """
        await send_email_notification(resident["email"], subject, html_content)
    
    # Delete the rejected user
    await db.users.delete_one({"id": user_id})
    
    return {"message": f"הרישום של {resident['full_name']} נדחה ונמחק מהמערכת"}

# ============== IMPORT RESIDENTS FROM EXCEL ==============

from openpyxl import load_workbook

class ImportResult(BaseModel):
    success_count: int
    error_count: int
    errors: List[str]

@api_router.post("/admin/import-residents")
async def import_residents_from_excel(file_data: str = None, user: dict = Depends(require_admin)):
    """Import residents from Excel file (base64 encoded)"""
    if not file_data:
        raise HTTPException(status_code=400, detail="נדרש קובץ Excel")
    
    try:
        # Decode base64 file
        import base64
        file_bytes = base64.b64decode(file_data.split(",")[1] if "," in file_data else file_data)
        
        # Load workbook
        wb = load_workbook(filename=BytesIO(file_bytes))
        ws = wb.active
        
        # Expected columns: תעודת זהות, שם מלא, טלפון, אימייל, כתובת, שנת לידה
        # First row is headers
        success_count = 0
        error_count = 0
        errors = []
        
        for row_num, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not row[0]:  # Skip empty rows
                continue
            
            try:
                id_number = str(row[0]).strip()
                full_name = str(row[1]).strip() if row[1] else ""
                phone = str(row[2]).strip() if row[2] else ""
                email = str(row[3]).strip() if row[3] else None
                address = str(row[4]).strip() if row[4] else ""
                birth_year = int(row[5]) if row[5] else 1990
                
                if not id_number or not full_name or not phone:
                    errors.append(f"שורה {row_num}: חסרים שדות חובה (ת.ז, שם, טלפון)")
                    error_count += 1
                    continue
                
                # Check if user already exists
                existing = await db.users.find_one({"id_number": id_number})
                if existing:
                    errors.append(f"שורה {row_num}: תושב עם ת.ז {id_number} כבר קיים במערכת")
                    error_count += 1
                    continue
                
                # Generate password from last 4 digits of ID
                password = id_number[-4:] if len(id_number) >= 4 else id_number
                
                # Create user
                new_user = {
                    "id": str(uuid.uuid4()),
                    "id_number": id_number,
                    "full_name": full_name,
                    "phone": phone,
                    "email": email if email and "@" in email else None,
                    "birth_year": birth_year,
                    "address": address,
                    "residence_start_date": datetime.now().strftime("%Y-%m-%d"),
                    "residence_end_date": None,
                    "role": "resident",
                    "is_verified": True,
                    "is_approved": True,  # Auto-approved when imported
                    "password_hash": hash_password(password),
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "imported_by": user["id"],
                    "imported_at": datetime.now(timezone.utc).isoformat()
                }
                
                await db.users.insert_one(new_user)
                success_count += 1
                
            except Exception as e:
                errors.append(f"שורה {row_num}: שגיאה - {str(e)}")
                error_count += 1
        
        return {
            "message": f"הייבוא הושלם: {success_count} תושבים יובאו בהצלחה",
            "success_count": success_count,
            "error_count": error_count,
            "errors": errors[:20]  # Limit errors shown
        }
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"שגיאה בקריאת הקובץ: {str(e)}")

@api_router.get("/admin/export-template")
async def export_import_template(user: dict = Depends(require_admin)):
    """Export Excel template for importing residents"""
    wb = Workbook()
    ws = wb.active
    ws.title = "תושבים"
    
    # Headers
    headers = ["תעודת זהות", "שם מלא", "טלפון", "אימייל", "כתובת", "שנת לידה"]
    header_fill = PatternFill(start_color="0f766e", end_color="0f766e", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal='center')
    
    # Example row
    example = ["123456789", "ישראל ישראלי", "0501234567", "israel@email.com", "רחוב הראשי 1", 1985]
    for col, value in enumerate(example, 1):
        ws.cell(row=2, column=col, value=value)
    
    # Adjust column widths
    ws.column_dimensions['A'].width = 15
    ws.column_dimensions['B'].width = 20
    ws.column_dimensions['C'].width = 15
    ws.column_dimensions['D'].width = 25
    ws.column_dimensions['E'].width = 20
    ws.column_dimensions['F'].width = 12
    
    ws.sheet_view.rightToLeft = True
    
    excel_buffer = BytesIO()
    wb.save(excel_buffer)
    excel_buffer.seek(0)
    
    return StreamingResponse(
        excel_buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=import_template.xlsx"}
    )

# ============== CERTIFICATE PDF ==============

def generate_certificate_html(request: dict, clerk_signature: str = None, council_stamp: str = None, council_logo: str = None) -> str:
    """Generate HTML template for certificate that matches the original document - fits on one A4 page"""
    
    # Checkbox helper
    def checkbox(checked):
        return "☑" if checked else "☐"
    
    def checked_class(checked):
        return "checked" if checked else ""
    
    residence_end = request.get('residence_end_date') or "ועד בכלל"
    processed_date = request.get('processed_at', '')[:10] if request.get('processed_at') else ''
    resident_address = request.get('resident_address') or "כפר ע'ג'ר"
    other_details = request.get('other_details') or '_______________'
    processed_by_name = request.get('processed_by_name', '')
    
    # Generate QR code for verification
    qr_data = f"CERT:{request.get('certificate_number')}|ID:{request.get('resident_id_number')}|DATE:{processed_date}"
    qr_code_base64 = generate_qr_code_base64(qr_data)
    qr_html = f'<img src="{qr_code_base64}" style="width: 50px; height: 50px;" />'
    
    # Signature and stamp HTML
    signature_html = f'<img src="{clerk_signature}" style="max-height: 40px; max-width: 80px;" />' if clerk_signature else '<div style="border-top: 1px solid #333; width: 80px; margin-top: 25px;"></div>'
    stamp_html = f'<img src="{council_stamp}" style="width: 60px; height: 60px; object-fit: contain;" />' if council_stamp else '''<div style="width: 60px; height: 60px; border: 2px solid #0f766e; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
        <span style="font-size: 6pt; color: #0f766e; text-align: center;">מועצה מקומית<br>כפר ע\'ג\'ר<br>חותמת</span>
    </div>'''
    logo_html = f'<img src="{council_logo}" style="height: 50px; max-width: 60px; object-fit: contain;" />' if council_logo else ''
    
    html = """
    <!DOCTYPE html>
    <html dir="rtl" lang="he">
    <head>
        <meta charset="UTF-8">
        <style>
            @import url('https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700&family=Assistant:wght@400;500;600&display=swap');
            
            @page {
                size: A4 portrait;
                margin: 8mm;
            }
            
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            html, body {
                width: 210mm;
                height: 297mm;
                overflow: hidden;
            }
            
            body {
                font-family: 'Assistant', 'Heebo', Arial, sans-serif;
                font-size: 8pt;
                line-height: 1.25;
                direction: rtl;
                color: #1a1a1a;
                padding: 6mm;
            }
            
            .container {
                width: 100%;
                max-width: 194mm;
                max-height: 281mm;
                margin: 0 auto;
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            
            .header {
                text-align: center;
                border-bottom: 2px double #0f766e;
                padding-bottom: 6px;
                margin-bottom: 6px;
            }
            
            .header h1 {
                font-size: 16pt;
                font-weight: 700;
                color: #0f766e;
                margin-bottom: 1px;
            }
            
            .header .subtitle {
                font-size: 9pt;
                color: #666;
            }
            
            .title-section {
                text-align: center;
                margin: 5px 0;
                padding: 6px;
                background: #f0fdf9;
                border: 1px solid #0f766e;
                border-radius: 3px;
            }
            
            .title-section h2 {
                font-size: 12pt;
                font-weight: 700;
                color: #0f766e;
                margin-bottom: 2px;
            }
            
            .title-section .legal {
                font-size: 6pt;
                color: #555;
            }
            
            .cert-number {
                margin: 5px 0;
                padding: 4px 8px;
                background: #fef3c7;
                border: 1px solid #f59e0b;
                border-radius: 3px;
                display: inline-block;
            }
            
            .cert-number strong {
                font-size: 10pt;
                color: #92400e;
            }
            
            .section {
                margin: 4px 0;
                padding: 6px;
                border: 1px solid #e5e7eb;
                border-radius: 3px;
            }
            
            .section-title {
                font-weight: 600;
                font-size: 8pt;
                color: #0f766e;
                margin-bottom: 4px;
                border-bottom: 1px solid #e5e7eb;
                padding-bottom: 2px;
            }
            
            .confirm-text {
                text-align: center;
                font-size: 9pt;
                margin: 5px 0;
            }
            
            .details-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 3px;
            }
            
            .detail-item {
                padding: 1px 0;
            }
            
            .detail-label {
                font-weight: 500;
                color: #666;
                font-size: 6pt;
            }
            
            .detail-value {
                font-weight: 600;
                font-size: 8pt;
            }
            
            .residence-box {
                text-align: center;
                padding: 6px;
                background: #f0fdf9;
                border: 1px solid #0f766e;
                border-radius: 3px;
                margin: 4px 0;
            }
            
            .residence-box .village {
                font-weight: 700;
                color: #0f766e;
                font-size: 10pt;
            }
            
            .checkboxes {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 2px;
            }
            
            .checkbox-item {
                padding: 1px 3px;
                font-size: 7pt;
                display: flex;
                align-items: center;
                gap: 2px;
            }
            
            .checkbox-item.checked {
                background: #dcfce7;
                border-radius: 2px;
            }
            
            .checkbox {
                font-size: 10pt;
                line-height: 1;
            }
            
            .declaration {
                font-size: 6pt;
                line-height: 1.3;
                padding: 6px;
                background: #f9fafb;
                border: 1px solid #e5e7eb;
                border-radius: 3px;
                margin: 4px 0;
            }
            
            .declaration-title {
                font-weight: 700;
                margin-bottom: 3px;
                color: #374151;
                font-size: 7pt;
            }
            
            .signature-section {
                display: grid;
                grid-template-columns: 1fr auto 1fr;
                gap: 10px;
                margin-top: 8px;
                padding-top: 8px;
                border-top: 1px solid #e5e7eb;
            }
            
            .signature-box {
                text-align: center;
            }
            
            .signature-box .label {
                font-size: 6pt;
                color: #666;
                margin-bottom: 2px;
            }
            
            .signature-box .value {
                font-weight: 600;
                font-size: 8pt;
            }
            
            .stamp-container {
                display: flex;
                justify-content: center;
                align-items: center;
            }
            
            .footer {
                text-align: center;
                margin-top: auto;
                padding-top: 4px;
                border-top: 1px solid #e5e7eb;
                font-size: 6pt;
                color: #666;
            }
            
            .digital-signature-notice {
                background: #e0f2fe;
                border: 1px solid #0284c7;
                border-radius: 3px;
                padding: 3px 6px;
                margin-top: 4px;
                font-size: 6pt;
                color: #0369a1;
                text-align: center;
            }
            
            @media print {
                html, body {
                    width: 210mm;
                    height: 297mm;
                    margin: 0;
                    padding: 0;
                }
                body {
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                    padding: 6mm;
                }
                .container {
                    page-break-inside: avoid;
                    page-break-after: avoid;
                    page-break-before: avoid;
                }
            }
        </style>
    </head>
    <body>
        <div class="container">
            <!-- Header -->
            <div class="header">
                <div style="display: flex; align-items: center; justify-content: center; gap: 15px;">
                    {{logo_html}}
                    <div>
                        <h1>מועצה מקומית כפר ע'ג'ר</h1>
                        <div class="subtitle">רמת הגולן</div>
                    </div>
                </div>
            </div>
            
            <!-- Title -->
            <div class="title-section">
                <h2>אישור תושבות</h2>
                <div class="legal">
                    מכוח סעיפים 11, 11א, ו-11ב לפקודת מס הכנסה וסעיף 11 לחוק אזור סחר חופשי באילת (התשמ"ה - 1985)
                </div>
            </div>
            
            <!-- Certificate Number -->
            <div style="text-align: left;">
                <div class="cert-number">
                    מספר אישור תושב: <strong>{{certificate_number}}</strong>
                </div>
            </div>
            
            <!-- Confirmation -->
            <p class="confirm-text">הריני לאשר בזאת כי:</p>
            
            <!-- Personal Details -->
            <div class="section">
                <div class="section-title">פרטי התושב/ת</div>
                <div class="details-grid">
                    <div class="detail-item">
                        <div class="detail-label">שם מלא (מר/גב')</div>
                        <div class="detail-value">{{resident_name}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">מספר תעודת זהות</div>
                        <div class="detail-value" style="direction: ltr; text-align: right;">{{resident_id_number}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">כתובת מגורים עיקרית</div>
                        <div class="detail-value">{{resident_address}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">שנת לידה</div>
                        <div class="detail-value">{{resident_birth_year}}</div>
                    </div>
                </div>
            </div>
            
            <!-- Residence Period -->
            <div class="residence-box">
                <p>הנו/הנה תושב/ת <span class="village">כפר ע'ג'ר</span></p>
                <p style="margin-top: 4px;">
                    מתאריך <strong>{{residence_start_date}}</strong>
                    עד <strong>{{residence_end}}</strong>
                </p>
            </div>
            
            <!-- Verification Methods -->
            <div class="section">
                <div class="section-title">האישור ניתן על בסיס הבדיקות הבאות:</div>
                <div class="checkboxes">
                    <div class="checkbox-item {{arnona_class}}">
                        <span class="checkbox">{{arnona_check}}</span>
                        <span>כרטסת המסים (ארנונה) של הרשות</span>
                    </div>
                    <div class="checkbox-item {{id_card_class}}">
                        <span class="checkbox">{{id_card_check}}</span>
                        <span>הרישום בתעודת הזהות</span>
                    </div>
                    <div class="checkbox-item {{children_class}}">
                        <span class="checkbox">{{children_check}}</span>
                        <span>ילדי המבקש/ת לומדים במוסד חינוכי ביישוב</span>
                    </div>
                    <div class="checkbox-item {{rent_class}}">
                        <span class="checkbox">{{rent_check}}</span>
                        <span>חוזה שכירות דירה/בית</span>
                    </div>
                    <div class="checkbox-item {{water_class}}">
                        <span class="checkbox">{{water_check}}</span>
                        <span>חשבון מים</span>
                    </div>
                    <div class="checkbox-item {{electricity_class}}">
                        <span class="checkbox">{{electricity_check}}</span>
                        <span>חשבון חשמל</span>
                    </div>
                    <div class="checkbox-item {{other_class}}" style="grid-column: span 2;">
                        <span class="checkbox">{{other_check}}</span>
                        <span>אחר: {{other_details}}</span>
                    </div>
                </div>
            </div>
            
            <!-- Declaration -->
            <div class="declaration">
                <div class="declaration-title">הצהרת המבקש/ת:</div>
                <p>
                    אני מצהיר/ה בזאת כי מקום מגוריי הקבוע הוא בכפר ע'ג'ר, כי בני משפחתי המתגוררים עמי גרים אף הם
                    ביישוב זה, וכי מרבית קשריי המשפחתיים, הכלכליים והחברתיים הם ביישוב זה.
                    ידוע לי כי ניהול מרכז חיים כפול ו/או קבלת הטבות מס שלא כדין הינם עבירה על החוק
                    והסמכות לקבוע אם אני זכאי/ת להטבות מס נתונה לרשות המסים בישראל.
                </p>
                <div style="margin-top: 8px; display: flex; justify-content: space-between; font-size: 8pt;">
                    <div><span class="detail-label">שם:</span> <strong>{{resident_name}}</strong></div>
                    <div><span class="detail-label">מספר זהות:</span> <strong>{{resident_id_number}}</strong></div>
                    <div><span class="detail-label">תאריך:</span> <strong>{{processed_date}}</strong></div>
                </div>
            </div>
            
            <!-- Signatures -->
            <div class="signature-section">
                <div class="signature-box">
                    <div class="label">תאריך</div>
                    <div class="value">{{processed_date}}</div>
                </div>
                <div class="signature-box">
                    <div class="label">חותמת הרשות</div>
                    <div class="stamp-container">
                        {{stamp_html}}
                    </div>
                </div>
                <div class="signature-box">
                    <div class="label">שם עובד/ת הרשות המקומית</div>
                    <div class="value">{{processed_by_name}}</div>
                    <div style="margin-top: 5px;">
                        {{signature_html}}
                    </div>
                    <div class="label">חתימה</div>
                </div>
            </div>
            
            <!-- Digital Signature Notice with QR Code -->
            <div class="digital-signature-notice" style="display: flex; align-items: center; justify-content: space-between;">
                <div style="flex: 1;">
                    <p style="margin: 0;">מסמך זה נחתם באופן דיגיטלי על ידי {{processed_by_name}} בתאריך {{processed_date}}</p>
                    <p style="margin: 2px 0 0 0; font-size: 5pt;">סרקו את קוד ה-QR לאימות האישור</p>
                </div>
                <div style="margin-right: 10px;">
                    {{qr_html}}
                </div>
            </div>
            
            <!-- Footer -->
            <div class="footer">
                <p>מועצה מקומית כפר ע'ג'ר | רמת הגולן</p>
                <p>* המקור יימסר לאזרח, העתק יישמר ע"י הרשות המקומית, בצירוף הבקשה והמסמכים שהוצגו ע"י הפונה</p>
            </div>
        </div>
    </body>
    </html>
    """
    
    # Replace placeholders
    replacements = {
        '{{certificate_number}}': request['certificate_number'],
        '{{resident_name}}': request['resident_name'],
        '{{resident_id_number}}': request['resident_id_number'],
        '{{resident_address}}': resident_address,
        '{{resident_birth_year}}': str(request['resident_birth_year']),
        '{{residence_start_date}}': request['residence_start_date'],
        '{{residence_end}}': residence_end,
        '{{processed_date}}': processed_date,
        '{{processed_by_name}}': processed_by_name,
        '{{other_details}}': other_details,
        '{{arnona_check}}': checkbox(request.get('arnona_verified')),
        '{{arnona_class}}': checked_class(request.get('arnona_verified')),
        '{{id_card_check}}': checkbox(request.get('id_card_verified')),
        '{{id_card_class}}': checked_class(request.get('id_card_verified')),
        '{{children_check}}': checkbox(request.get('children_education_verified')),
        '{{children_class}}': checked_class(request.get('children_education_verified')),
        '{{rent_check}}': checkbox(request.get('rent_contract_verified')),
        '{{rent_class}}': checked_class(request.get('rent_contract_verified')),
        '{{water_check}}': checkbox(request.get('water_bill_verified')),
        '{{water_class}}': checked_class(request.get('water_bill_verified')),
        '{{electricity_check}}': checkbox(request.get('electricity_bill_verified')),
        '{{electricity_class}}': checked_class(request.get('electricity_bill_verified')),
        '{{other_check}}': checkbox(request.get('other_verified')),
        '{{other_class}}': checked_class(request.get('other_verified')),
        '{{signature_html}}': signature_html,
        '{{stamp_html}}': stamp_html,
        '{{logo_html}}': logo_html,
        '{{qr_html}}': qr_html,
    }
    
    for placeholder, value in replacements.items():
        html = html.replace(placeholder, value)
    
    return html

@api_router.get("/certificate/{request_id}/pdf")
async def get_certificate_pdf(request_id: str, user: dict = Depends(get_current_user)):
    request_data = await db.requests.find_one({"id": request_id}, {"_id": 0})
    if not request_data:
        raise HTTPException(status_code=404, detail="אישור לא נמצא")
    
    # Only owner, clerk who processed, or admin can view
    if user["role"] == "resident" and request_data["resident_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="אין הרשאה לצפות באישור זה")
    
    if request_data["status"] != "approved":
        raise HTTPException(status_code=400, detail="אישור טרם אושר")
    
    # Get clerk signature if exists
    clerk_signature = None
    if request_data.get("processed_by"):
        clerk = await db.users.find_one({"id": request_data["processed_by"]}, {"_id": 0, "signature": 1})
        if clerk and clerk.get("signature"):
            clerk_signature = clerk["signature"]
    
    # Get council stamp
    settings = await db.settings.find_one({"type": "council_stamp"}, {"_id": 0})
    council_stamp = settings.get("stamp") if settings else None
    
    # Get council logo
    logo_settings = await db.settings.find_one({"type": "council_logo"}, {"_id": 0})
    council_logo = logo_settings.get("logo") if logo_settings else None
    
    # Return HTML for client-side PDF generation
    html_content = generate_certificate_html(request_data, clerk_signature, council_stamp, council_logo)
    
    return {"html": html_content, "certificate_number": request_data['certificate_number']}

@api_router.get("/certificate/{request_id}/html")
async def get_certificate_html(request_id: str, user: dict = Depends(get_current_user)):
    """Return HTML for printing/PDF generation"""
    request_data = await db.requests.find_one({"id": request_id}, {"_id": 0})
    if not request_data:
        raise HTTPException(status_code=404, detail="אישור לא נמצא")
    
    if user["role"] == "resident" and request_data["resident_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="אין הרשאה לצפות באישור זה")
    
    if request_data["status"] != "approved":
        raise HTTPException(status_code=400, detail="אישור טרם אושר")
    
    # Get clerk signature if exists
    clerk_signature = None
    if request_data.get("processed_by"):
        clerk = await db.users.find_one({"id": request_data["processed_by"]}, {"_id": 0, "signature": 1})
        if clerk and clerk.get("signature"):
            clerk_signature = clerk["signature"]
    
    # Get council stamp
    settings = await db.settings.find_one({"type": "council_stamp"}, {"_id": 0})
    council_stamp = settings.get("stamp") if settings else None
    
    # Get council logo
    logo_settings = await db.settings.find_one({"type": "council_logo"}, {"_id": 0})
    council_logo = logo_settings.get("logo") if logo_settings else None
    
    from fastapi.responses import HTMLResponse
    html_content = generate_certificate_html(request_data, clerk_signature, council_stamp, council_logo)
    return HTMLResponse(content=html_content)

# ============== SIGNATURE & STAMP MANAGEMENT ==============

class SignatureUpload(BaseModel):
    signature: str  # Base64 encoded image

class StampUpload(BaseModel):
    stamp: str  # Base64 encoded image

@api_router.post("/admin/employees/{employee_id}/signature")
async def upload_employee_signature(employee_id: str, data: SignatureUpload, user: dict = Depends(require_admin)):
    """Upload signature for an employee"""
    employee = await db.users.find_one({"id": employee_id, "role": {"$in": ["clerk", "admin"]}})
    if not employee:
        raise HTTPException(status_code=404, detail="עובד לא נמצא")
    
    await db.users.update_one(
        {"id": employee_id},
        {"$set": {"signature": data.signature}}
    )
    return {"message": "החתימה הועלתה בהצלחה"}

@api_router.delete("/admin/employees/{employee_id}/signature")
async def delete_employee_signature(employee_id: str, user: dict = Depends(require_admin)):
    """Delete signature for an employee"""
    await db.users.update_one(
        {"id": employee_id},
        {"$unset": {"signature": ""}}
    )
    return {"message": "החתימה נמחקה בהצלחה"}

@api_router.post("/admin/council-stamp")
async def upload_council_stamp(data: StampUpload, user: dict = Depends(require_admin)):
    """Upload council official stamp"""
    await db.settings.update_one(
        {"type": "council_stamp"},
        {"$set": {"stamp": data.stamp, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    return {"message": "חותמת הרשות הועלתה בהצלחה"}

@api_router.get("/admin/council-stamp")
async def get_council_stamp(user: dict = Depends(require_admin)):
    """Get council official stamp"""
    settings = await db.settings.find_one({"type": "council_stamp"}, {"_id": 0})
    return {"stamp": settings.get("stamp") if settings else None}

@api_router.delete("/admin/council-stamp")
async def delete_council_stamp(user: dict = Depends(require_admin)):
    """Delete council official stamp"""
    await db.settings.delete_one({"type": "council_stamp"})
    return {"message": "חותמת הרשות נמחקה בהצלחה"}

# ============== LOGO MANAGEMENT ==============

class LogoUpload(BaseModel):
    logo: str  # Base64 encoded image

@api_router.post("/admin/council-logo")
async def upload_council_logo(data: LogoUpload, user: dict = Depends(require_admin)):
    """Upload council logo"""
    await db.settings.update_one(
        {"type": "council_logo"},
        {"$set": {"logo": data.logo, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    return {"message": "לוגו המועצה הועלה בהצלחה"}

@api_router.get("/admin/council-logo")
async def get_council_logo(user: dict = Depends(require_admin)):
    """Get council logo (admin only)"""
    settings = await db.settings.find_one({"type": "council_logo"}, {"_id": 0})
    return {"logo": settings.get("logo") if settings else None}

@api_router.get("/public/council-logo")
async def get_public_council_logo():
    """Get council logo (public access for landing page)"""
    settings = await db.settings.find_one({"type": "council_logo"}, {"_id": 0})
    return {"logo": settings.get("logo") if settings else None}

@api_router.delete("/admin/council-logo")
async def delete_council_logo(user: dict = Depends(require_admin)):
    """Delete council logo"""
    await db.settings.delete_one({"type": "council_logo"})
    return {"message": "לוגו המועצה נמחק בהצלחה"}

@api_router.get("/certificate/{request_id}")
async def get_certificate_data(request_id: str, user: dict = Depends(get_current_user)):
    request = await db.requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="אישור לא נמצא")
    
    if user["role"] == "resident" and request["resident_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="אין הרשאה לצפות באישור זה")
    
    return request

# ============== SETUP DEFAULT ADMIN ==============

@api_router.post("/setup/init")
async def initialize_system():
    # Check if admin exists
    admin = await db.users.find_one({"role": "admin"})
    if admin:
        return {"message": "המערכת כבר מאותחלת"}
    
    # Create default admin
    admin_user = UserBase(
        id_number="000000000",
        full_name="מנהל מערכת",
        phone="0500000000",
        email="admin@ghajar.gov.il",
        birth_year=1990,
        residence_start_date="2020-01-01",
        role="admin",
        is_verified=True
    )
    
    admin_dict = admin_user.model_dump()
    admin_dict["password_hash"] = hash_password("admin123")
    admin_dict["created_at"] = admin_dict["created_at"].isoformat()
    
    await db.users.insert_one(admin_dict)
    
    # Initialize sequence counter
    current_year = datetime.now().year
    await db.sequences.update_one(
        {"year": current_year},
        {"$setOnInsert": {"count": 0}},
        upsert=True
    )
    
    return {
        "message": "המערכת אותחלה בהצלחה",
        "admin_credentials": {
            "id_number": "000000000",
            "password": "admin123"
        }
    }

@api_router.get("/")
async def root():
    return {"message": "Ghajar Council Certificate System API", "version": "1.0"}

# ============== EMAIL NOTIFICATIONS ==============

async def send_email_notification(to_email: str, subject: str, html_content: str):
    """Send email notification using Resend"""
    if not RESEND_API_KEY:
        logger.warning("Resend API key not configured, skipping email")
        return False
    
    try:
        params = {
            "from": SENDER_EMAIL,
            "to": [to_email],
            "subject": subject,
            "html": html_content
        }
        
        # Run sync SDK in thread to keep FastAPI non-blocking
        email = await asyncio.to_thread(resend.Emails.send, params)
        logger.info(f"Email sent successfully to {to_email}, ID: {email.get('id')}")
        return True
    except Exception as e:
        logger.error(f"Failed to send email: {str(e)}")
        return False

async def send_certificate_approval_email(request_data: dict):
    """Send certificate approval notification email"""
    resident = await db.users.find_one({"id": request_data["resident_id"]}, {"_id": 0})
    if not resident or not resident.get("email"):
        logger.info(f"No email for resident {request_data['resident_id']}")
        return False
    
    subject = f"אישור תושבות מספר {request_data['certificate_number']} אושר"
    
    html_content = f"""
    <!DOCTYPE html>
    <html dir="rtl" lang="he">
    <head><meta charset="UTF-8"></head>
    <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
            <h2 style="color: #0f766e;">מועצה מקומית כפר ע'ג'ר</h2>
            <h3>אישור תושבות מוכן!</h3>
            <p>שלום {resident['full_name']},</p>
            <p>בקשתך לאישור תושבות <strong>אושרה</strong>.</p>
            <div style="background: #f0fdf9; border: 1px solid #0f766e; border-radius: 4px; padding: 15px; margin: 20px 0;">
                <p><strong>מספר אישור:</strong> {request_data['certificate_number']}</p>
                <p><strong>תאריך אישור:</strong> {request_data['processed_at'][:10]}</p>
                <p><strong>אושר על ידי:</strong> {request_data['processed_by_name']}</p>
            </div>
            <p>ניתן להוריד את האישור מהמערכת.</p>
            <hr style="border-color: #e5e7eb;">
            <p style="font-size: 12px; color: #666;">מועצה מקומית כפר ע'ג'ר | רמת הגולן</p>
        </div>
    </body>
    </html>
    """
    
    return await send_email_notification(resident["email"], subject, html_content)

# ============== QR CODE GENERATION ==============

def generate_qr_code_base64(data: str) -> str:
    """Generate QR code and return as base64 string"""
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=4,
        border=2,
    )
    qr.add_data(data)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)
    
    return f"data:image/png;base64,{base64.b64encode(buffer.getvalue()).decode()}"

# ============== REPORTS & STATISTICS ==============

class ReportFilter(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    clerk_id: Optional[str] = None
    status: Optional[str] = "approved"

@api_router.post("/admin/reports/certificates")
async def get_certificates_report(filters: ReportFilter, user: dict = Depends(require_admin)):
    """Get certificates report with filters"""
    query = {}
    
    if filters.status:
        query["status"] = filters.status
    
    if filters.clerk_id:
        query["processed_by"] = filters.clerk_id
    
    if filters.start_date or filters.end_date:
        date_query = {}
        if filters.start_date:
            date_query["$gte"] = filters.start_date
        if filters.end_date:
            date_query["$lte"] = filters.end_date + "T23:59:59"
        query["processed_at"] = date_query
    
    certificates = await db.requests.find(query, {"_id": 0}).sort("processed_at", -1).to_list(1000)
    
    return {
        "count": len(certificates),
        "certificates": certificates
    }

@api_router.get("/admin/reports/by-clerk")
async def get_report_by_clerk(user: dict = Depends(require_admin)):
    """Get report grouped by clerk"""
    pipeline = [
        {"$match": {"status": "approved"}},
        {"$group": {
            "_id": "$processed_by",
            "clerk_name": {"$first": "$processed_by_name"},
            "count": {"$sum": 1},
            "last_approval": {"$max": "$processed_at"}
        }},
        {"$sort": {"count": -1}}
    ]
    
    results = await db.requests.aggregate(pipeline).to_list(100)
    return results

@api_router.get("/admin/reports/statistics")
async def get_advanced_statistics(user: dict = Depends(require_admin)):
    """Get advanced statistics for admin dashboard"""
    current_year = datetime.now().year
    
    # Get monthly statistics for current year
    pipeline = [
        {"$match": {
            "status": "approved",
            "processed_at": {"$regex": f"^{current_year}"}
        }},
        {"$addFields": {
            "month": {"$substr": ["$processed_at", 5, 2]}
        }},
        {"$group": {
            "_id": "$month",
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]
    
    monthly_data = await db.requests.aggregate(pipeline).to_list(12)
    
    # Fill in missing months with 0
    monthly_stats = {}
    for i in range(1, 13):
        month_str = f"{i:02d}"
        monthly_stats[month_str] = 0
    
    for item in monthly_data:
        monthly_stats[item["_id"]] = item["count"]
    
    # Get yearly totals
    yearly_pipeline = [
        {"$match": {"status": "approved"}},
        {"$addFields": {
            "year": {"$substr": ["$processed_at", 0, 4]}
        }},
        {"$group": {
            "_id": "$year",
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": -1}}
    ]
    
    yearly_data = await db.requests.aggregate(yearly_pipeline).to_list(10)
    
    return {
        "monthly_stats": monthly_stats,
        "yearly_stats": yearly_data,
        "current_year": current_year
    }

@api_router.get("/admin/reports/export-excel")
async def export_certificates_to_excel(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user: dict = Depends(require_admin)
):
    """Export certificates to Excel file"""
    query = {"status": "approved"}
    
    if start_date or end_date:
        date_query = {}
        if start_date:
            date_query["$gte"] = start_date
        if end_date:
            date_query["$lte"] = end_date + "T23:59:59"
        query["processed_at"] = date_query
    
    certificates = await db.requests.find(query, {"_id": 0}).sort("processed_at", -1).to_list(5000)
    
    # Create Excel workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "אישורים"
    
    # Style definitions
    header_fill = PatternFill(start_color="0f766e", end_color="0f766e", fill_type="solid")
    header_font_white = Font(bold=True, size=12, color="FFFFFF")
    thin_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )
    
    # Headers
    headers = ["מספר אישור", "שם התושב", "תעודת זהות", "תאריך הנפקה", "אושר ע\"י", "כתובת", "שנת לידה"]
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font_white
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center')
        cell.border = thin_border
    
    # Data rows
    for row, cert in enumerate(certificates, 2):
        ws.cell(row=row, column=1, value=cert.get("certificate_number", "")).border = thin_border
        ws.cell(row=row, column=2, value=cert.get("resident_name", "")).border = thin_border
        ws.cell(row=row, column=3, value=cert.get("resident_id_number", "")).border = thin_border
        ws.cell(row=row, column=4, value=cert.get("processed_at", "")[:10] if cert.get("processed_at") else "").border = thin_border
        ws.cell(row=row, column=5, value=cert.get("processed_by_name", "")).border = thin_border
        ws.cell(row=row, column=6, value=cert.get("resident_address", "")).border = thin_border
        ws.cell(row=row, column=7, value=cert.get("resident_birth_year", "")).border = thin_border
    
    # Adjust column widths
    ws.column_dimensions['A'].width = 15
    ws.column_dimensions['B'].width = 20
    ws.column_dimensions['C'].width = 15
    ws.column_dimensions['D'].width = 15
    ws.column_dimensions['E'].width = 20
    ws.column_dimensions['F'].width = 20
    ws.column_dimensions['G'].width = 12
    
    # Set RTL
    ws.sheet_view.rightToLeft = True
    
    # Save to BytesIO
    excel_buffer = BytesIO()
    wb.save(excel_buffer)
    excel_buffer.seek(0)
    
    filename = f"certificates_report_{datetime.now().strftime('%Y%m%d')}.xlsx"
    
    return StreamingResponse(
        excel_buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

# ============== CLERK STATISTICS ==============

@api_router.get("/clerk/my-stats")
async def get_clerk_stats(user: dict = Depends(require_clerk_or_admin)):
    """Get statistics for current clerk"""
    current_year = datetime.now().year
    
    # Total certificates issued by this clerk
    total = await db.requests.count_documents({
        "processed_by": user["id"],
        "status": "approved"
    })
    
    # This year
    this_year = await db.requests.count_documents({
        "processed_by": user["id"],
        "status": "approved",
        "processed_at": {"$regex": f"^{current_year}"}
    })
    
    # This month
    current_month = datetime.now().strftime("%Y-%m")
    this_month = await db.requests.count_documents({
        "processed_by": user["id"],
        "status": "approved",
        "processed_at": {"$regex": f"^{current_month}"}
    })
    
    # Pending requests
    pending = await db.requests.count_documents({"status": "pending"})
    
    return {
        "total_approved": total,
        "this_year": this_year,
        "this_month": this_month,
        "pending": pending
    }

# ============== YEAR TRANSITION ==============

@api_router.post("/admin/year-transition")
async def perform_year_transition(user: dict = Depends(require_admin)):
    """Reset certificate numbering for new year"""
    current_year = datetime.now().year
    next_year = current_year + 1
    
    # Check if next year sequence already exists
    existing = await db.sequences.find_one({"year": next_year})
    if existing:
        return {"message": f"רצף שנת {next_year} כבר קיים", "count": existing.get("count", 0)}
    
    # Create new sequence for next year
    await db.sequences.insert_one({
        "year": next_year,
        "count": 0
    })
    
    # Log the transition
    await db.year_transitions.insert_one({
        "from_year": current_year,
        "to_year": next_year,
        "performed_by": user["id"],
        "performed_by_name": user["full_name"],
        "performed_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {
        "message": f"מעבר לשנת {next_year} בוצע בהצלחה",
        "new_year": next_year,
        "starting_number": 1
    }

@api_router.get("/admin/year-sequences")
async def get_year_sequences(user: dict = Depends(require_admin)):
    """Get all year sequences"""
    sequences = await db.sequences.find({}, {"_id": 0}).sort("year", -1).to_list(20)
    return sequences

# ============== NOTIFICATION SETTINGS ==============

class NotificationSettings(BaseModel):
    email_enabled: bool = True
    whatsapp_enabled: bool = False
    push_enabled: bool = True
    notify_on_certificate_approved: bool = True
    notify_on_certificate_rejected: bool = True
    notify_on_registration_approved: bool = True
    notify_on_new_request: bool = True

@api_router.get("/admin/notification-settings")
async def get_notification_settings(user: dict = Depends(require_admin)):
    """Get notification settings"""
    settings = await db.settings.find_one({"type": "notification_settings"}, {"_id": 0})
    if not settings:
        # Default settings
        return {
            "email_enabled": True,
            "whatsapp_enabled": False,
            "push_enabled": True,
            "notify_on_certificate_approved": True,
            "notify_on_certificate_rejected": True,
            "notify_on_registration_approved": True,
            "notify_on_new_request": True,
            "twilio_configured": bool(TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN),
            "vapid_configured": bool(VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY)
        }
    return {
        **settings,
        "twilio_configured": bool(TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN),
        "vapid_configured": bool(VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY)
    }

@api_router.put("/admin/notification-settings")
async def update_notification_settings(settings: NotificationSettings, user: dict = Depends(require_admin)):
    """Update notification settings"""
    await db.settings.update_one(
        {"type": "notification_settings"},
        {"$set": {
            "type": "notification_settings",
            **settings.model_dump(),
            "updated_by": user["id"],
            "updated_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    return {"message": "הגדרות ההתראות עודכנו בהצלחה"}

# ============== WHATSAPP INTEGRATION ==============

async def send_whatsapp_message(to_phone: str, message: str) -> bool:
    """Send WhatsApp message using Twilio"""
    if not twilio_client or not TWILIO_WHATSAPP_NUMBER:
        logger.warning("Twilio not configured, skipping WhatsApp message")
        return False
    
    try:
        # Format phone number for WhatsApp
        formatted_phone = to_phone.replace("-", "").replace(" ", "")
        if not formatted_phone.startswith("+"):
            # Assume Israeli number
            if formatted_phone.startswith("0"):
                formatted_phone = "+972" + formatted_phone[1:]
            else:
                formatted_phone = "+972" + formatted_phone
        
        # Run sync Twilio call in thread
        def send_msg():
            return twilio_client.messages.create(
                from_=f"whatsapp:{TWILIO_WHATSAPP_NUMBER}",
                to=f"whatsapp:{formatted_phone}",
                body=message
            )
        
        result = await asyncio.to_thread(send_msg)
        logger.info(f"WhatsApp message sent to {formatted_phone}, SID: {result.sid}")
        return True
    except Exception as e:
        logger.error(f"Failed to send WhatsApp message: {str(e)}")
        return False

@api_router.post("/admin/test-whatsapp")
async def test_whatsapp(phone: str, user: dict = Depends(require_admin)):
    """Test WhatsApp connection"""
    if not twilio_client:
        raise HTTPException(status_code=400, detail="Twilio לא מוגדר. נא להוסיף TWILIO_ACCOUNT_SID ו-TWILIO_AUTH_TOKEN")
    
    success = await send_whatsapp_message(phone, "🔔 הודעת בדיקה ממועצה מקומית כפר ע'ג'ר")
    if success:
        return {"message": "הודעת WhatsApp נשלחה בהצלחה!"}
    raise HTTPException(status_code=500, detail="שגיאה בשליחת הודעת WhatsApp")

# ============== PUSH NOTIFICATIONS ==============

class PushSubscription(BaseModel):
    endpoint: str
    keys: Dict[str, str]

@api_router.get("/push/vapid-key")
async def get_vapid_public_key():
    """Get VAPID public key for push subscription"""
    if not VAPID_PUBLIC_KEY:
        raise HTTPException(status_code=400, detail="Push notifications not configured")
    return {"publicKey": VAPID_PUBLIC_KEY}

@api_router.post("/push/subscribe")
async def subscribe_push(subscription: PushSubscription, user: dict = Depends(get_current_user)):
    """Subscribe to push notifications"""
    await db.push_subscriptions.update_one(
        {"user_id": user["id"]},
        {"$set": {
            "user_id": user["id"],
            "user_role": user["role"],
            "endpoint": subscription.endpoint,
            "keys": subscription.keys,
            "created_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    return {"message": "נרשמת להתראות בהצלחה"}

@api_router.delete("/push/unsubscribe")
async def unsubscribe_push(user: dict = Depends(get_current_user)):
    """Unsubscribe from push notifications"""
    await db.push_subscriptions.delete_many({"user_id": user["id"]})
    return {"message": "בוטלה ההרשמה להתראות"}

async def send_push_notification(user_id: str, title: str, body: str, url: str = "/"):
    """Send push notification to a specific user"""
    if not VAPID_PUBLIC_KEY or not VAPID_PRIVATE_KEY:
        return False
    
    subscriptions = await db.push_subscriptions.find({"user_id": user_id}, {"_id": 0}).to_list(10)
    
    for sub in subscriptions:
        try:
            subscription_info = {
                "endpoint": sub["endpoint"],
                "keys": sub["keys"]
            }
            
            payload = json.dumps({
                "title": title,
                "body": body,
                "url": url,
                "icon": "/logo192.png"
            })
            
            await asyncio.to_thread(
                webpush,
                subscription_info,
                payload,
                vapid_private_key=VAPID_PRIVATE_KEY,
                vapid_claims=VAPID_CLAIMS
            )
            logger.info(f"Push notification sent to user {user_id}")
        except WebPushException as e:
            logger.error(f"Push notification failed: {str(e)}")
            # Remove invalid subscription
            if e.response and e.response.status_code in [404, 410]:
                await db.push_subscriptions.delete_one({"endpoint": sub["endpoint"]})
    
    return True

async def send_push_to_role(role: str, title: str, body: str, url: str = "/"):
    """Send push notification to all users with a specific role"""
    subscriptions = await db.push_subscriptions.find({"user_role": role}, {"_id": 0}).to_list(100)
    
    for sub in subscriptions:
        try:
            subscription_info = {
                "endpoint": sub["endpoint"],
                "keys": sub["keys"]
            }
            
            payload = json.dumps({
                "title": title,
                "body": body,
                "url": url,
                "icon": "/logo192.png"
            })
            
            await asyncio.to_thread(
                webpush,
                subscription_info,
                payload,
                vapid_private_key=VAPID_PRIVATE_KEY,
                vapid_claims=VAPID_CLAIMS
            )
        except Exception as e:
            logger.error(f"Push to role failed: {str(e)}")

# ============== UNIFIED NOTIFICATION SENDER ==============

async def send_all_notifications(
    user_id: str = None,
    user_phone: str = None,
    user_email: str = None,
    title: str = "",
    body: str = "",
    email_html: str = None,
    notification_type: str = "general",
    url: str = "/"
):
    """Send notifications via all enabled channels"""
    settings = await db.settings.find_one({"type": "notification_settings"}, {"_id": 0})
    if not settings:
        settings = {
            "email_enabled": True,
            "whatsapp_enabled": False,
            "push_enabled": True
        }
    
    results = {"email": False, "whatsapp": False, "push": False}
    
    # Send email
    if settings.get("email_enabled") and user_email:
        results["email"] = await send_email_notification(
            user_email, 
            title, 
            email_html or f"<p>{body}</p>"
        )
    
    # Send WhatsApp
    if settings.get("whatsapp_enabled") and user_phone:
        results["whatsapp"] = await send_whatsapp_message(user_phone, f"{title}\n\n{body}")
    
    # Send Push
    if settings.get("push_enabled") and user_id:
        results["push"] = await send_push_notification(user_id, title, body, url)
    
    return results

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
