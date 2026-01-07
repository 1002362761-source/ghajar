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

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make HTTP request with error handling"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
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

    def test_certificate_pdf_generation(self):
        """Test certificate PDF generation"""
        print("\n📄 Testing Certificate PDF Generation...")
        
        if not hasattr(self, 'processed_request_id') or not self.admin_token:
            self.log_test("Certificate PDF generation", False, "No processed request available")
            return False
        
        # Test PDF endpoint (should return binary data)
        url = f"{self.base_url}/certificate/{self.processed_request_id}/pdf"
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        try:
            response = requests.get(url, headers=headers, timeout=10)
            if response.status_code == 200 and response.headers.get('content-type') == 'application/pdf':
                self.log_test("Certificate PDF generation", True, f"PDF size: {len(response.content)} bytes")
                return True
            else:
                self.log_test("Certificate PDF generation", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Certificate PDF generation", False, str(e))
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
            self.test_admin_stats,
            self.test_certificate_pdf_generation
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