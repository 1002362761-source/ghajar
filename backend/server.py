from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import bcrypt
import jwt
from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'ghajar-council-secret-key-2026')
JWT_ALGORITHM = 'HS256'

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
        residence_end_date=data.residence_end_date
    )
    
    user_dict = user.model_dump()
    user_dict["password_hash"] = hash_password(data.password)
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    
    await db.users.insert_one(user_dict)
    
    # Mock WhatsApp verification code
    verification_code = "123456"  # In production, send via WhatsApp
    
    return {
        "message": "נרשמת בהצלחה! קוד אימות נשלח ל-WhatsApp",
        "verification_code": verification_code,  # Remove in production
        "user_id": user.id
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
    
    token = create_token(user["id"], user["role"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "id_number": user["id_number"],
            "full_name": user["full_name"],
            "role": user["role"],
            "is_verified": user["is_verified"]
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
        "processed_at": datetime.now(timezone.utc).isoformat()
    }
    
    if data.status == "approved":
        update_data["certificate_number"] = await get_next_certificate_number()
    elif data.status == "rejected":
        update_data["rejection_reason"] = data.rejection_reason
    
    await db.requests.update_one(
        {"id": request_id},
        {"$set": update_data}
    )
    
    # Mock notification - in production send to WhatsApp/Email
    if data.status == "approved":
        message = f"האישור שלך מוכן! מספר אישור: {update_data.get('certificate_number')}"
    else:
        message = f"הבקשה נדחתה. סיבה: {data.rejection_reason}"
    
    return {"message": "הבקשה עודכנה בהצלחה", "notification": message}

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
    
    return {
        "total_requests": total_requests,
        "pending": pending,
        "approved": approved,
        "rejected": rejected,
        "total_residents": total_residents,
        "total_employees": total_employees
    }

# ============== CERTIFICATE PDF ==============

@api_router.get("/certificate/{request_id}/pdf")
async def get_certificate_pdf(request_id: str, user: dict = Depends(get_current_user)):
    request = await db.requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="אישור לא נמצא")
    
    # Only owner, clerk who processed, or admin can view
    if user["role"] == "resident" and request["resident_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="אין הרשאה לצפות באישור זה")
    
    if request["status"] != "approved":
        raise HTTPException(status_code=400, detail="אישור טרם אושר")
    
    # Generate PDF
    buffer = BytesIO()
    p = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4
    
    # RTL text helper
    def draw_rtl_text(text, x, y, font_size=12):
        p.setFont("Helvetica", font_size)
        # Reverse for RTL display
        p.drawRightString(x, y, text)
    
    # Header
    p.setFillColor(HexColor("#0F766E"))
    p.rect(0, height - 80, width, 80, fill=True, stroke=False)
    p.setFillColor(HexColor("#FFFFFF"))
    p.setFont("Helvetica-Bold", 24)
    p.drawCentredString(width / 2, height - 45, "Ghajar Local Council")
    p.setFont("Helvetica", 14)
    p.drawCentredString(width / 2, height - 65, "Residency Certificate")
    
    # Certificate Number
    p.setFillColor(HexColor("#000000"))
    p.setFont("Helvetica-Bold", 14)
    p.drawString(50, height - 120, f"Certificate No: {request['certificate_number']}")
    
    # Main Content Box
    p.setStrokeColor(HexColor("#0F766E"))
    p.setLineWidth(2)
    p.rect(40, height - 500, width - 80, 350, fill=False, stroke=True)
    
    y = height - 160
    line_height = 25
    
    content = [
        f"Full Name: {request['resident_name']}",
        f"ID Number: {request['resident_id_number']}",
        f"Address: {request['resident_address']}",
        f"Birth Year: {request['resident_birth_year']}",
        f"Residence From: {request['residence_start_date']}",
        f"Residence Until: {request.get('residence_end_date') or 'Present'}",
        "",
        "Verification Methods:",
    ]
    
    p.setFont("Helvetica", 12)
    for line in content:
        p.drawString(60, y, line)
        y -= line_height
    
    # Checkboxes
    verifications = [
        ("arnona_verified", "Municipal Tax (Arnona) Records"),
        ("id_card_verified", "ID Card Registration"),
        ("children_education_verified", "Children Education Records"),
        ("rent_contract_verified", "Rent Contract"),
        ("water_bill_verified", "Water Bill"),
        ("electricity_bill_verified", "Electricity Bill"),
        ("other_verified", f"Other: {request.get('other_details', '')}"),
    ]
    
    for key, label in verifications:
        checkbox = "[X]" if request.get(key) else "[ ]"
        p.drawString(70, y, f"{checkbox} {label}")
        y -= 20
    
    # Footer
    y -= 40
    p.setFont("Helvetica-Bold", 11)
    p.drawString(60, y, f"Processed by: {request.get('processed_by_name', 'N/A')}")
    p.drawString(60, y - 20, f"Date: {request.get('processed_at', '')[:10]}")
    
    # Stamp placeholder
    p.setStrokeColor(HexColor("#0F766E"))
    p.setLineWidth(1)
    p.circle(width - 100, y - 30, 40, stroke=True, fill=False)
    p.setFont("Helvetica", 8)
    p.drawCentredString(width - 100, y - 30, "OFFICIAL")
    p.drawCentredString(width - 100, y - 40, "SEAL")
    
    p.save()
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=certificate_{request['certificate_number'].replace('/', '_')}.pdf"}
    )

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
