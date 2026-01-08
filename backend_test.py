#!/usr/bin/env python3
"""
Backend API Testing for Ghajar Council Certificate System
Tests all endpoints with Hebrew resident certificate workflow
"""

import requests
import sys
import json
from datetime import datetime
import time
import base64
from openpyxl import Workbook
from io import BytesIO
import urllib.parse

class GhajarAPITester:
    def __init__(self, base_url="https://resident-certs.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.admin_token = None
        self.resident_token = None
        self.clerk_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200, form_data=False):
        """Make HTTP request with error handling"""
        url = f"{self.base_url}/{endpoint}"
        headers = {}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                if form_data:
                    response = requests.post(url, data=data, headers=headers, timeout=10)
                else:
                    headers['Content-Type'] = 'application/json'
                    response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                headers['Content-Type'] = 'application/json'
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            
            success = response.status_code == expected_status
            return success, response.json() if success else {}, response.status_code
        except Exception as e:
            return False, {}, str(e)

    def test_system_initialization(self):
        """Test system initialization"""
        print("\n🔧 Testing System Initialization...")
        
        success, response, status = self.make_request('POST', 'setup/init', expected_status=200)
        if success:
            self.log_test("System initialization", True)
            return True
        else:
            # System might already be initialized
            if status == 200 or "כבר מאותחלת" in str(response):
                self.log_test("System already initialized", True)
                return True
            else:
                self.log_test("System initialization", False, f"Status: {status}")
                return False

    def test_admin_login(self):
        """Test admin login with default credentials"""
        print("\n👤 Testing Admin Login...")
        
        success, response, status = self.make_request(
            'POST', 'auth/login',
            data={"id_number": "000000000", "password": "admin123"}
        )
        
        if success and 'token' in response:
            self.admin_token = response['token']
            self.log_test("Admin login", True)
            return True
        else:
            self.log_test("Admin login", False, f"Status: {status}, Response: {response}")
            return False

    def test_resident_registration(self):
        """Test resident registration"""
        print("\n📝 Testing Resident Registration...")
        
        # Generate unique test data
        timestamp = int(time.time())
        test_resident = {
            "id_number": f"12345{timestamp % 10000:04d}",
            "full_name": "אברהם כהן",
            "phone": "050-1234567",
            "email": f"test{timestamp}@example.com",
            "birth_year": 1985,
            "address": "רחוב הגליל 15",
            "residence_start_date": "2020-01-01",
            "residence_end_date": None,
            "password": "test123456"
        }
        
        success, response, status = self.make_request(
            'POST', 'auth/register',
            data=test_resident,
            expected_status=200
        )
        
        if success:
            self.test_resident_data = test_resident
            self.log_test("Resident registration", True)
            return True
        else:
            self.log_test("Resident registration", False, f"Status: {status}, Response: {response}")
            return False

    def test_resident_login(self):
        """Test resident login"""
        print("\n🔑 Testing Resident Login...")
        
        if not hasattr(self, 'test_resident_data'):
            self.log_test("Resident login", False, "No test resident data available")
            return False
        
        success, response, status = self.make_request(
            'POST', 'auth/login',
            data={
                "id_number": self.test_resident_data["id_number"],
                "password": self.test_resident_data["password"]
            }
        )
        
        if success and 'token' in response:
            self.resident_token = response['token']
            self.log_test("Resident login", True)
            return True
        else:
            self.log_test("Resident login", False, f"Status: {status}, Response: {response}")
            return False

    def test_create_certificate_request(self):
        """Test creating certificate request"""
        print("\n📄 Testing Certificate Request Creation...")
        
        if not self.resident_token:
            self.log_test("Certificate request creation", False, "No resident token")
            return False
        
        success, response, status = self.make_request(
            'POST', 'requests',
            data={"purpose": "אישור תושבות לצורכי מס"},
            token=self.resident_token
        )
        
        if success:
            self.test_request_id = response.get('request_id')
            self.log_test("Certificate request creation", True)
            return True
        else:
            self.log_test("Certificate request creation", False, f"Status: {status}, Response: {response}")
            return False

    def test_get_pending_requests(self):
        """Test getting pending requests (clerk/admin endpoint)"""
        print("\n📋 Testing Get Pending Requests...")
        
        if not self.admin_token:
            self.log_test("Get pending requests", False, "No admin token")
            return False
        
        success, response, status = self.make_request(
            'GET', 'requests/pending',
            token=self.admin_token
        )
        
        if success:
            pending_count = len(response) if isinstance(response, list) else 0
            self.log_test("Get pending requests", True, f"Found {pending_count} pending requests")
            return True
        else:
            self.log_test("Get pending requests", False, f"Status: {status}")
            return False

    def test_process_certificate_request(self):
        """Test processing certificate request"""
        print("\n✅ Testing Certificate Request Processing...")
        
        if not self.admin_token:
            self.log_test("Process certificate request", False, "No admin token")
            return False
        
        # First get pending requests to find one to process
        success, pending_requests, status = self.make_request(
            'GET', 'requests/pending',
            token=self.admin_token
        )
        
        if not success or not pending_requests:
            self.log_test("Process certificate request", False, "No pending requests found")
            return False
        
        # Process the first pending request
        request_to_process = pending_requests[0]
        process_data = {
            "arnona_verified": True,
            "id_card_verified": True,
            "children_education_verified": False,
            "rent_contract_verified": True,
            "water_bill_verified": False,
            "electricity_bill_verified": False,
            "other_verified": False,
            "other_details": "",
            "status": "approved"
        }
        
        success, response, status = self.make_request(
            'PUT', f'requests/{request_to_process["id"]}/process',
            data=process_data,
            token=self.admin_token
        )
        
        if success:
            self.processed_request_id = request_to_process["id"]
            self.log_test("Process certificate request", True)
            return True
        else:
            self.log_test("Process certificate request", False, f"Status: {status}, Response: {response}")
            return False

    def test_certificate_numbering(self):
        """Test certificate sequential numbering"""
        print("\n🔢 Testing Certificate Numbering...")
        
        if not hasattr(self, 'processed_request_id') or not self.admin_token:
            self.log_test("Certificate numbering", False, "No processed request available")
            return False
        
        success, response, status = self.make_request(
            'GET', f'certificate/{self.processed_request_id}',
            token=self.admin_token
        )
        
        if success and 'certificate_number' in response:
            cert_number = response['certificate_number']
            # Check format like "1/2026"
            if '/' in cert_number and cert_number.split('/')[1] == str(datetime.now().year):
                self.log_test("Certificate numbering", True, f"Certificate number: {cert_number}")
                return True
            else:
                self.log_test("Certificate numbering", False, f"Invalid format: {cert_number}")
                return False
        else:
            self.log_test("Certificate numbering", False, f"Status: {status}")
            return False

    def test_add_employee(self):
        """Test adding new employee (clerk)"""
        print("\n👥 Testing Add Employee...")
        
        if not self.admin_token:
            self.log_test("Add employee", False, "No admin token")
            return False
        
        timestamp = int(time.time())
        new_clerk = {
            "id_number": f"98765{timestamp % 10000:04d}",
            "full_name": "רחל לוי",
            "phone": "052-9876543",
            "email": f"clerk{timestamp}@ghajar.gov.il",
            "password": "clerk123456",
            "role": "clerk"
        }
        
        success, response, status = self.make_request(
            'POST', 'admin/employees',
            data=new_clerk,
            token=self.admin_token
        )
        
        if success:
            self.test_clerk_data = new_clerk
            self.log_test("Add employee", True)
            return True
        else:
            self.log_test("Add employee", False, f"Status: {status}, Response: {response}")
            return False

    def test_clerk_login(self):
        """Test clerk login"""
        print("\n🔐 Testing Clerk Login...")
        
        if not hasattr(self, 'test_clerk_data'):
            self.log_test("Clerk login", False, "No test clerk data available")
            return False
        
        success, response, status = self.make_request(
            'POST', 'auth/login',
            data={
                "id_number": self.test_clerk_data["id_number"],
                "password": self.test_clerk_data["password"]
            }
        )
        
        if success and 'token' in response:
            self.clerk_token = response['token']
            self.log_test("Clerk login", True)
            return True
        else:
            self.log_test("Clerk login", False, f"Status: {status}, Response: {response}")
            return False

    def test_admin_stats(self):
        """Test admin statistics endpoint"""
        print("\n📊 Testing Admin Statistics...")
        
        if not self.admin_token:
            self.log_test("Admin statistics", False, "No admin token")
            return False
        
        success, response, status = self.make_request(
            'GET', 'admin/stats',
            token=self.admin_token
        )
        
        if success:
            required_fields = ['total_requests', 'pending', 'approved', 'rejected', 'total_residents', 'total_employees']
            has_all_fields = all(field in response for field in required_fields)
            if has_all_fields:
                self.log_test("Admin statistics", True, f"Stats: {response}")
                return True
            else:
                self.log_test("Admin statistics", False, "Missing required fields")
                return False
        else:
            self.log_test("Admin statistics", False, f"Status: {status}")
            return False

    def test_employee_edit_api(self):
        """Test employee edit API (PUT /api/admin/employees/{employee_id})"""
        print("\n✏️ Testing Employee Edit API...")
        
        if not self.admin_token:
            self.log_test("Employee edit API", False, "No admin token")
            return False
        
        # First get list of employees to find one to edit
        success, employees, status = self.make_request(
            'GET', 'admin/employees',
            token=self.admin_token
        )
        
        if not success or not employees:
            self.log_test("Employee edit API", False, "No employees found to edit")
            return False
        
        # Find a non-admin employee to edit (avoid editing the main admin)
        employee_to_edit = None
        for emp in employees:
            if emp.get('id_number') != '000000000':  # Skip main admin
                employee_to_edit = emp
                break
        
        if not employee_to_edit:
            # Create a test employee first
            timestamp = int(time.time())
            new_employee = {
                "id_number": f"11111{timestamp % 10000:04d}",
                "full_name": "עובד בדיקה",
                "phone": "050-1111111",
                "email": f"test_employee{timestamp}@ghajar.gov.il",
                "password": "test123456",
                "role": "clerk"
            }
            
            success, response, status = self.make_request(
                'POST', 'admin/employees',
                data=new_employee,
                token=self.admin_token
            )
            
            if not success:
                self.log_test("Employee edit API", False, "Failed to create test employee")
                return False
            
            # Get the created employee
            success, employees, status = self.make_request(
                'GET', 'admin/employees',
                token=self.admin_token
            )
            
            for emp in employees:
                if emp.get('id_number') == new_employee['id_number']:
                    employee_to_edit = emp
                    break
        
        if not employee_to_edit:
            self.log_test("Employee edit API", False, "Could not find employee to edit")
            return False
        
        # Test editing the employee
        edit_data = {
            "full_name": "שם עובד מעודכן",
            "phone": "052-9999999",
            "email": "updated_employee@ghajar.gov.il",
            "role": "clerk"
        }
        
        success, response, status = self.make_request(
            'PUT', f'admin/employees/{employee_to_edit["id"]}',
            data=edit_data,
            token=self.admin_token
        )
        
        if success:
            # Verify the changes were persisted
            success_verify, updated_employees, status_verify = self.make_request(
                'GET', 'admin/employees',
                token=self.admin_token
            )
            
            if success_verify:
                updated_employee = None
                for emp in updated_employees:
                    if emp.get('id') == employee_to_edit['id']:
                        updated_employee = emp
                        break
                
                if updated_employee and updated_employee.get('full_name') == edit_data['full_name']:
                    self.log_test("Employee edit API", True, "Employee updated and changes persisted")
                    self.test_employee_id = employee_to_edit['id']  # Store for delete test
                    return True
                else:
                    self.log_test("Employee edit API", False, "Changes not persisted")
                    return False
            else:
                self.log_test("Employee edit API", False, "Could not verify changes")
                return False
        else:
            self.log_test("Employee edit API", False, f"Status: {status}, Response: {response}")
            return False

    def test_employee_delete_api(self):
        """Test employee delete API (DELETE /api/admin/employees/{employee_id})"""
        print("\n🗑️ Testing Employee Delete API...")
        
        if not self.admin_token:
            self.log_test("Employee delete API", False, "No admin token")
            return False
        
        # Create a test employee to delete
        timestamp = int(time.time())
        test_employee = {
            "id_number": f"22222{timestamp % 10000:04d}",
            "full_name": "עובד למחיקה",
            "phone": "050-2222222",
            "email": f"delete_test{timestamp}@ghajar.gov.il",
            "password": "test123456",
            "role": "clerk"
        }
        
        success, response, status = self.make_request(
            'POST', 'admin/employees',
            data=test_employee,
            token=self.admin_token
        )
        
        if not success:
            self.log_test("Employee delete API", False, "Failed to create test employee for deletion")
            return False
        
        # Get the created employee ID
        success, employees, status = self.make_request(
            'GET', 'admin/employees',
            token=self.admin_token
        )
        
        employee_to_delete = None
        for emp in employees:
            if emp.get('id_number') == test_employee['id_number']:
                employee_to_delete = emp
                break
        
        if not employee_to_delete:
            self.log_test("Employee delete API", False, "Could not find created employee")
            return False
        
        # Delete the employee
        success, response, status = self.make_request(
            'DELETE', f'admin/employees/{employee_to_delete["id"]}',
            token=self.admin_token
        )
        
        if success:
            # Verify employee is removed
            success_verify, updated_employees, status_verify = self.make_request(
                'GET', 'admin/employees',
                token=self.admin_token
            )
            
            if success_verify:
                employee_still_exists = any(emp.get('id') == employee_to_delete['id'] for emp in updated_employees)
                if not employee_still_exists:
                    self.log_test("Employee delete API", True, "Employee successfully deleted")
                    return True
                else:
                    self.log_test("Employee delete API", False, "Employee still exists after deletion")
                    return False
            else:
                self.log_test("Employee delete API", False, "Could not verify deletion")
                return False
        else:
            self.log_test("Employee delete API", False, f"Status: {status}, Response: {response}")
            return False

    def test_certificate_delete_api(self):
        """Test certificate delete API (DELETE /api/admin/certificates/{certificate_id})"""
        print("\n🗑️ Testing Certificate Delete API...")
        
        if not self.admin_token:
            self.log_test("Certificate delete API", False, "No admin token")
            return False
        
        # Get list of certificates
        success, certificates, status = self.make_request(
            'GET', 'admin/all-certificates',
            token=self.admin_token
        )
        
        if not success:
            self.log_test("Certificate delete API", False, f"Failed to get certificates: {status}")
            return False
        
        if not certificates:
            self.log_test("Certificate delete API", False, "No certificates found to delete")
            return False
        
        # Use the first certificate for deletion test
        certificate_to_delete = certificates[0]
        certificate_id = certificate_to_delete.get('id')
        
        if not certificate_id:
            self.log_test("Certificate delete API", False, "Certificate ID not found")
            return False
        
        # Delete the certificate
        success, response, status = self.make_request(
            'DELETE', f'admin/certificates/{certificate_id}',
            token=self.admin_token
        )
        
        if success:
            # Verify certificate is removed
            success_verify, updated_certificates, status_verify = self.make_request(
                'GET', 'admin/all-certificates',
                token=self.admin_token
            )
            
            if success_verify:
                certificate_still_exists = any(cert.get('id') == certificate_id for cert in updated_certificates)
                if not certificate_still_exists:
                    self.log_test("Certificate delete API", True, f"Certificate {certificate_to_delete.get('certificate_number', '')} successfully deleted")
                    return True
                else:
                    self.log_test("Certificate delete API", False, "Certificate still exists after deletion")
                    return False
            else:
                self.log_test("Certificate delete API", False, "Could not verify deletion")
                return False
        else:
            self.log_test("Certificate delete API", False, f"Status: {status}, Response: {response}")
            return False

    def test_certificate_pdf_generation(self):
        """Test certificate PDF HTML generation for single A4 page"""
        print("\n📄 Testing Certificate PDF HTML Generation...")
        
        if not self.admin_token:
            self.log_test("Certificate PDF HTML generation", False, "No admin token")
            return False
        
        # Get existing certificates instead of relying on processed_request_id
        success, certificates, status = self.make_request(
            'GET', 'admin/all-certificates',
            token=self.admin_token
        )
        
        if not success or not certificates:
            self.log_test("Certificate PDF HTML generation", False, "No certificates available for PDF test")
            return False
        
        # Use the first available certificate
        certificate_id = certificates[0].get('id')
        
        # Test HTML endpoint (returns JSON with HTML content)
        success, response, status = self.make_request(
            'GET', f'certificate/{certificate_id}/pdf',
            token=self.admin_token
        )
        
        if success and 'html' in response:
            html_content = response['html']
            
            # Check for single-page CSS optimizations
            single_page_indicators = [
                '@page',  # CSS page rules
                'A4 portrait',  # A4 page size
                'page-break-inside: avoid',  # Prevent page breaks
                'max-height: 281mm',  # A4 height constraint
                'overflow: hidden'  # Prevent overflow
            ]
            
            found_indicators = []
            for indicator in single_page_indicators:
                if indicator in html_content:
                    found_indicators.append(indicator)
            
            if len(found_indicators) >= 3:  # At least 3 indicators should be present
                self.log_test("Certificate PDF HTML generation", True, f"Single-page optimizations found: {found_indicators}")
                return True
            else:
                self.log_test("Certificate PDF HTML generation", False, f"Missing single-page optimizations. Found: {found_indicators}")
                return False
        else:
            self.log_test("Certificate PDF HTML generation", False, f"Status: {status}, Response: {response}")
            return False

    def test_registration_approval_workflow(self):
        """Test complete registration approval workflow"""
        print("\n🔐 Testing Registration Approval Workflow...")
        
        if not self.admin_token:
            self.log_test("Registration approval workflow", False, "No admin token")
            return False
        
        # Step 1: Register a new resident (should return pending_approval: true)
        timestamp = int(time.time())
        test_resident = {
            "id_number": f"999999{timestamp % 1000:03d}",
            "full_name": "מוחמד אחמד",
            "phone": "050-9876543",
            "email": f"pending{timestamp}@example.com",
            "birth_year": 1990,
            "address": "רחוב השלום 10",
            "residence_start_date": "2023-01-01",
            "residence_end_date": None,
            "password": "pending123"
        }
        
        success, response, status = self.make_request(
            'POST', 'auth/register',
            data=test_resident,
            expected_status=200
        )
        
        if not success or not response.get('pending_approval'):
            self.log_test("Registration approval workflow - Step 1", False, f"Registration should return pending_approval: true. Status: {status}, Response: {response}")
            return False
        
        self.pending_resident_data = test_resident
        self.pending_user_id = response.get('user_id')
        self.log_test("Registration approval workflow - Step 1", True, "New resident registered with pending approval")
        
        # Step 2: Try to login with new resident (should fail with 403)
        success, response, status = self.make_request(
            'POST', 'auth/login',
            data={
                "id_number": test_resident["id_number"],
                "password": test_resident["password"]
            },
            expected_status=403
        )
        
        if status != 403:
            self.log_test("Registration approval workflow - Step 2", False, f"Login should fail with 403. Got status: {status}")
            return False
        
        if "ממתין לאישור" not in str(response.get('detail', '')):
            self.log_test("Registration approval workflow - Step 2", False, f"Should get 'waiting for approval' message. Got: {response}")
            return False
        
        self.log_test("Registration approval workflow - Step 2", True, "Login correctly blocked for unapproved resident")
        
        # Step 3: Get pending registrations list
        success, pending_registrations, status = self.make_request(
            'GET', 'admin/pending-registrations',
            token=self.admin_token
        )
        
        if not success:
            self.log_test("Registration approval workflow - Step 3", False, f"Failed to get pending registrations. Status: {status}")
            return False
        
        # Find our test resident in the list
        found_pending = False
        for reg in pending_registrations:
            if reg.get('id_number') == test_resident['id_number']:
                found_pending = True
                break
        
        if not found_pending:
            self.log_test("Registration approval workflow - Step 3", False, "Test resident not found in pending registrations")
            return False
        
        self.log_test("Registration approval workflow - Step 3", True, f"Found {len(pending_registrations)} pending registrations including test resident")
        
        # Step 4: Approve the registration
        success, response, status = self.make_request(
            'POST', f'admin/registrations/{self.pending_user_id}/approve',
            token=self.admin_token
        )
        
        if not success:
            self.log_test("Registration approval workflow - Step 4", False, f"Failed to approve registration. Status: {status}, Response: {response}")
            return False
        
        self.log_test("Registration approval workflow - Step 4", True, "Registration approved successfully")
        
        # Step 5: Try to login with approved resident (should succeed now)
        success, response, status = self.make_request(
            'POST', 'auth/login',
            data={
                "id_number": test_resident["id_number"],
                "password": test_resident["password"]
            },
            expected_status=200
        )
        
        if not success or 'token' not in response:
            self.log_test("Registration approval workflow - Step 5", False, f"Login should succeed after approval. Status: {status}, Response: {response}")
            return False
        
        self.log_test("Registration approval workflow - Step 5", True, "Login successful after approval")
        
        return True

    def test_registration_rejection_workflow(self):
        """Test registration rejection workflow"""
        print("\n❌ Testing Registration Rejection Workflow...")
        
        if not self.admin_token:
            self.log_test("Registration rejection workflow", False, "No admin token")
            return False
        
        # Step 1: Register a new resident for rejection test
        timestamp = int(time.time())
        test_resident = {
            "id_number": f"888888{timestamp % 1000:03d}",
            "full_name": "עלי חסן",
            "phone": "050-8888888",
            "email": f"reject{timestamp}@example.com",
            "birth_year": 1985,
            "address": "רחוב הזית 5",
            "residence_start_date": "2023-01-01",
            "residence_end_date": None,
            "password": "reject123"
        }
        
        success, response, status = self.make_request(
            'POST', 'auth/register',
            data=test_resident,
            expected_status=200
        )
        
        if not success:
            self.log_test("Registration rejection workflow", False, f"Failed to register test resident. Status: {status}")
            return False
        
        user_id = response.get('user_id')
        
        # Step 2: Reject the registration with reason
        reject_data = {
            "reason": "מסמכים לא תקינים - נדרש לעדכן כתובת בתעודת זהות"
        }
        
        success, response, status = self.make_request(
            'POST', f'admin/registrations/{user_id}/reject',
            data=reject_data,
            token=self.admin_token
        )
        
        if not success:
            self.log_test("Registration rejection workflow", False, f"Failed to reject registration. Status: {status}, Response: {response}")
            return False
        
        self.log_test("Registration rejection workflow", True, "Registration rejected successfully with reason")
        
        # Step 3: Verify user is deleted from system
        success, response, status = self.make_request(
            'POST', 'auth/login',
            data={
                "id_number": test_resident["id_number"],
                "password": test_resident["password"]
            },
            expected_status=401  # Should fail because user is deleted
        )
        
        if status == 401:
            self.log_test("Registration rejection workflow - Cleanup", True, "Rejected user correctly removed from system")
            return True
        else:
            self.log_test("Registration rejection workflow - Cleanup", False, f"Rejected user still exists. Status: {status}")
            return False

    def test_excel_import_template(self):
        """Test Excel import template download"""
        print("\n📊 Testing Excel Import Template Download...")
        
        if not self.admin_token:
            self.log_test("Excel import template", False, "No admin token")
            return False
        
        # Test template download endpoint
        url = f"{self.base_url}/admin/export-template"
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        try:
            response = requests.get(url, headers=headers, timeout=10)
            
            if response.status_code == 200:
                # Check if response is Excel file
                content_type = response.headers.get('content-type', '')
                if 'spreadsheet' in content_type or 'excel' in content_type:
                    self.log_test("Excel import template", True, f"Template downloaded successfully. Content-Type: {content_type}")
                    return True
                else:
                    self.log_test("Excel import template", False, f"Invalid content type: {content_type}")
                    return False
            else:
                self.log_test("Excel import template", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Excel import template", False, f"Exception: {str(e)}")
            return False

    def test_excel_import_residents(self):
        """Test importing residents from Excel"""
        print("\n📥 Testing Excel Import Residents...")
        
        if not self.admin_token:
            self.log_test("Excel import residents", False, "No admin token")
            return False
        
        # Create a simple Excel file content in base64 for testing
        # This simulates an Excel file with resident data
        
        # Create test Excel file
        wb = Workbook()
        ws = wb.active
        ws.title = "תושבים"
        
        # Headers
        headers = ["תעודת זהות", "שם מלא", "טלפון", "אימייל", "כתובת", "שנת לידה"]
        for col, header in enumerate(headers, 1):
            ws.cell(row=1, column=col, value=header)
        
        # Test data
        timestamp = int(time.time())
        test_residents = [
            [f"11111{timestamp % 10000:04d}", "יוסף כהן", "050-1111111", f"yosef{timestamp}@example.com", "רחוב הדקל 1", 1980],
            [f"22222{timestamp % 10000:04d}", "מרים לוי", "052-2222222", f"miriam{timestamp}@example.com", "רחוב הזית 2", 1985],
            [f"33333{timestamp % 10000:04d}", "אחמד עלי", "054-3333333", f"ahmad{timestamp}@example.com", "רחוב השלום 3", 1990]
        ]
        
        for row_num, resident_data in enumerate(test_residents, 2):
            for col, value in enumerate(resident_data, 1):
                ws.cell(row=row_num, column=col, value=value)
        
        # Save to BytesIO and encode to base64
        excel_buffer = BytesIO()
        wb.save(excel_buffer)
        excel_buffer.seek(0)
        excel_base64 = base64.b64encode(excel_buffer.getvalue()).decode()
        
        # Test import using form data (application/x-www-form-urlencoded)
        import urllib.parse
        url = f"{self.base_url}/admin/import-residents"
        headers = {
            'Authorization': f'Bearer {self.admin_token}',
            'Content-Type': 'application/x-www-form-urlencoded'
        }
        
        try:
            # Send as form-encoded data
            form_data = urllib.parse.urlencode({'file_data': excel_base64})
            response = requests.post(url, data=form_data, headers=headers, timeout=30)
            
            if response.status_code == 200:
                response_data = response.json()
                success_count = response_data.get('success_count', 0)
                error_count = response_data.get('error_count', 0)
                
                if success_count > 0:
                    self.log_test("Excel import residents", True, f"Imported {success_count} residents successfully, {error_count} errors")
                    self.imported_residents = test_residents  # Store for verification
                    return True
                else:
                    self.log_test("Excel import residents", False, f"No residents imported. Errors: {response_data.get('errors', [])}")
                    return False
            else:
                self.log_test("Excel import residents", False, f"Status: {response.status_code}, Response: {response.text[:200]}")
                return False
        except Exception as e:
            self.log_test("Excel import residents", False, f"Exception: {str(e)}")
            return False

    def test_stats_with_pending_registrations(self):
        """Test admin stats includes pending_registrations count"""
        print("\n📈 Testing Stats with Pending Registrations...")
        
        if not self.admin_token:
            self.log_test("Stats with pending registrations", False, "No admin token")
            return False
        
        success, response, status = self.make_request(
            'GET', 'admin/stats',
            token=self.admin_token
        )
        
        if success:
            required_fields = ['total_requests', 'pending', 'approved', 'rejected', 'total_residents', 'total_employees', 'pending_registrations']
            has_all_fields = all(field in response for field in required_fields)
            
            if has_all_fields:
                pending_registrations = response.get('pending_registrations', 0)
                self.log_test("Stats with pending registrations", True, f"Stats include pending_registrations: {pending_registrations}")
                return True
            else:
                missing_fields = [field for field in required_fields if field not in response]
                self.log_test("Stats with pending registrations", False, f"Missing fields: {missing_fields}")
                return False
        else:
            self.log_test("Stats with pending registrations", False, f"Status: {status}")
            return False

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Ghajar Council Certificate System Backend Tests")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)
        
        # Test sequence
        tests = [
            self.test_system_initialization,
            self.test_admin_login,
            self.test_resident_registration,
            self.test_resident_login,
            self.test_create_certificate_request,
            self.test_get_pending_requests,
            self.test_process_certificate_request,
            self.test_certificate_numbering,
            self.test_add_employee,
            self.test_clerk_login,
            self.test_employee_edit_api,
            self.test_employee_delete_api,
            self.test_certificate_delete_api,
            self.test_admin_stats,
            self.test_certificate_pdf_generation,
            # New registration approval and Excel import tests
            self.test_registration_approval_workflow,
            self.test_registration_rejection_workflow,
            self.test_excel_import_template,
            self.test_excel_import_residents,
            self.test_stats_with_pending_registrations
        ]
        
        for test in tests:
            try:
                test()
            except Exception as e:
                self.log_test(test.__name__, False, f"Exception: {str(e)}")
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"Success Rate: {success_rate:.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print("⚠️  Some tests failed. Check the details above.")
            return 1

def main():
    tester = GhajarAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())