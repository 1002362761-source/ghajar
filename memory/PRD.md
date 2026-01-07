# PRD - מערכת אישורי תושבות מועצה מקומית ע'ג'ר

## Original Problem Statement
בניית מערכת להנפקת אישורי תושב למועצה מקומית ע'ג'ר - המערכת כוללת מצב מנהל ומצב משתמש/תושב. כל אישור תושב מקבל מספר סידורי חדש (1/2026 וכו'). המערכת מאפשרת לתושבים לבקש אישורים ולפקידים לאשר אותם.

## User Personas
1. **תושב** - מבקש אישור תושבות
2. **פקיד** - מעבד בקשות ומסמן אימותים
3. **מנהל** - מנהל עובדים וצופה בדוחות

## Core Requirements (Static)
- הרשמה ואימות תושבים
- בקשת אישור תושבות
- עיבוד בקשות עם checkboxes לאימות
- מספור סידורי אוטומטי לפי שנה
- יצירת PDF דיגיטלי
- ניהול עובדים
- צפייה בסטטיסטיקות ודוחות

## What's Been Implemented (January 2026)

### Backend (FastAPI + MongoDB)
- ✅ User authentication (JWT)
- ✅ User registration with roles (resident, clerk, admin)
- ✅ Certificate request creation
- ✅ Request processing with verification checkboxes
- ✅ Sequential certificate numbering (X/YEAR)
- ✅ PDF generation (basic)
- ✅ Employee management (CRUD)
- ✅ Statistics API

### Frontend (React + Tailwind)
- ✅ Landing page with RTL Hebrew support
- ✅ Login/Register pages
- ✅ Resident dashboard (request + history)
- ✅ Clerk dashboard (pending + processed)
- ✅ Admin dashboard (employees + certificates + stats)
- ✅ Certificate view page with digital design
- ✅ PDF download functionality

### Verification Checkboxes
- ✅ כרטסת המסים (ארנונה)
- ✅ הרישום בתעודת הזהות
- ✅ ילדי המבקש במוסד חינוכי
- ✅ חוזה שכירות
- ✅ חשבון מים
- ✅ חשבון חשמל
- ✅ אחר (עם פירוט)

## MOCKED Features
- 🔶 WhatsApp notifications (simulated)
- 🔶 Email notifications (simulated)
- 🔶 WhatsApp verification code (hardcoded: 123456)

## Prioritized Backlog

### P0 (Critical) - Done
- [x] Basic auth flow
- [x] Certificate request workflow
- [x] Sequential numbering
- [x] Admin management

### P1 (High Priority) - Pending
- [ ] Real WhatsApp integration (Twilio)
- [ ] Real Email notifications (SendGrid/Resend)
- [ ] Hebrew font support in PDF
- [ ] Better PDF design matching original document

### P2 (Medium Priority) - Pending
- [ ] Dark mode support
- [ ] Print-optimized certificate
- [ ] Request history filtering
- [ ] Export reports to Excel
- [ ] Batch certificate processing

### P3 (Low Priority)
- [ ] Arabic language support
- [ ] Mobile app (PWA)
- [ ] SMS notifications
- [ ] Audit log

## Default Credentials
- **Admin**: ID=000000000, Password=admin123

## Tech Stack
- Backend: FastAPI + MongoDB
- Frontend: React + Tailwind + Shadcn/UI
- PDF: html2canvas + jsPDF (client) / ReportLab (server)
