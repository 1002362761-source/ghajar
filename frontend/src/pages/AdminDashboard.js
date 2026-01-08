import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { toast } from "sonner";
import { 
  Building2, LogOut, Users, FileText, Clock, CheckCircle, XCircle, 
  Plus, Trash2, ClipboardList, BarChart3, Eye, Upload, Pen, Stamp, Image, Edit,
  Download, Calendar, RefreshCw, TrendingUp, ArrowUpDown, UserPlus, UserCheck, UserX, FileSpreadsheet,
  Bell, Settings, Mail, MessageCircle
} from "lucide-react";
import { Switch } from "../components/ui/switch";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const AdminDashboard = () => {
  const { user, logout, getAuthHeaders } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [councilStamp, setCouncilStamp] = useState(null);
  const [councilLogo, setCouncilLogo] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showSignatureDialog, setShowSignatureDialog] = useState(false);
  const [showStampDialog, setShowStampDialog] = useState(false);
  const [showLogoDialog, setShowLogoDialog] = useState(false);
  const [showEditEmployeeDialog, setShowEditEmployeeDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState(null);
  const [showDeleteCertConfirm, setShowDeleteCertConfirm] = useState(false);
  const [certToDelete, setCertToDelete] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState({
    id: "",
    full_name: "",
    phone: "",
    email: "",
    role: "",
    password: ""
  });
  
  // New state for reports and year transition
  const [clerkStats, setClerkStats] = useState([]);
  const [yearSequences, setYearSequences] = useState([]);
  const [showYearTransitionDialog, setShowYearTransitionDialog] = useState(false);
  const [reportStartDate, setReportStartDate] = useState("");
  const [reportEndDate, setReportEndDate] = useState("");
  const [sortField, setSortField] = useState("processed_at");
  const [sortDirection, setSortDirection] = useState("desc");
  
  // Registration approval state
  const [pendingRegistrations, setPendingRegistrations] = useState([]);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectingUser, setRejectingUser] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [importingFile, setImportingFile] = useState(false);
  const importFileRef = useRef(null);
  
  // Notification settings state
  const [notificationSettings, setNotificationSettings] = useState({
    email_enabled: true,
    whatsapp_enabled: false,
    push_enabled: true,
    notify_on_certificate_approved: true,
    notify_on_certificate_rejected: true,
    notify_on_registration_approved: true,
    notify_on_new_request: true,
    twilio_configured: false,
    vapid_configured: false
  });
  const [savingSettings, setSavingSettings] = useState(false);
  
  const signatureInputRef = useRef(null);
  const stampInputRef = useRef(null);
  const logoInputRef = useRef(null);
  
  const [newEmployee, setNewEmployee] = useState({
    id_number: "",
    full_name: "",
    phone: "",
    email: "",
    password: "",
    role: "clerk"
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, employeesRes, certsRes, stampRes, logoRes, clerkStatsRes, yearSeqRes, pendingRegsRes, notifSettingsRes] = await Promise.all([
        axios.get(`${API}/admin/stats`, { headers: getAuthHeaders() }),
        axios.get(`${API}/admin/employees`, { headers: getAuthHeaders() }),
        axios.get(`${API}/admin/all-certificates`, { headers: getAuthHeaders() }),
        axios.get(`${API}/admin/council-stamp`, { headers: getAuthHeaders() }).catch(() => ({ data: { stamp: null } })),
        axios.get(`${API}/admin/council-logo`, { headers: getAuthHeaders() }).catch(() => ({ data: { logo: null } })),
        axios.get(`${API}/admin/reports/by-clerk`, { headers: getAuthHeaders() }).catch(() => ({ data: [] })),
        axios.get(`${API}/admin/year-sequences`, { headers: getAuthHeaders() }).catch(() => ({ data: [] })),
        axios.get(`${API}/admin/pending-registrations`, { headers: getAuthHeaders() }).catch(() => ({ data: [] })),
        axios.get(`${API}/admin/notification-settings`, { headers: getAuthHeaders() }).catch(() => ({ data: {} }))
      ]);
      setStats(statsRes.data);
      setEmployees(employeesRes.data);
      setCertificates(certsRes.data);
      setCouncilStamp(stampRes.data.stamp);
      setCouncilLogo(logoRes.data.logo);
      setClerkStats(clerkStatsRes.data);
      setYearSequences(yearSeqRes.data);
      setPendingRegistrations(pendingRegsRes.data);
      if (notifSettingsRes.data) {
        setNotificationSettings(prev => ({ ...prev, ...notifSettingsRes.data }));
      }
    } catch (error) {
      toast.error("שגיאה בטעינת הנתונים");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNotificationSettings = async () => {
    setSavingSettings(true);
    try {
      await axios.put(`${API}/admin/notification-settings`, {
        email_enabled: notificationSettings.email_enabled,
        whatsapp_enabled: notificationSettings.whatsapp_enabled,
        push_enabled: notificationSettings.push_enabled,
        notify_on_certificate_approved: notificationSettings.notify_on_certificate_approved,
        notify_on_certificate_rejected: notificationSettings.notify_on_certificate_rejected,
        notify_on_registration_approved: notificationSettings.notify_on_registration_approved,
        notify_on_new_request: notificationSettings.notify_on_new_request
      }, { headers: getAuthHeaders() });
      toast.success("הגדרות ההתראות נשמרו בהצלחה!");
    } catch (error) {
      toast.error("שגיאה בשמירת ההגדרות");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    setAddingEmployee(true);
    
    try {
      await axios.post(`${API}/admin/employees`, newEmployee, {
        headers: getAuthHeaders()
      });
      toast.success("העובד נוסף בהצלחה!");
      setShowAddEmployee(false);
      setNewEmployee({
        id_number: "",
        full_name: "",
        phone: "",
        email: "",
        password: "",
        role: "clerk"
      });
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בהוספת עובד";
      toast.error(message);
    } finally {
      setAddingEmployee(false);
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    try {
      await axios.delete(`${API}/admin/employees/${employeeId}`, {
        headers: getAuthHeaders()
      });
      toast.success("העובד הוסר בהצלחה");
      setShowDeleteConfirm(false);
      setEmployeeToDelete(null);
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בהסרת עובד";
      toast.error(message);
    }
  };

  const handleEditEmployee = (employee) => {
    setEditingEmployee({
      id: employee.id,
      full_name: employee.full_name,
      phone: employee.phone,
      email: employee.email || "",
      role: employee.role,
      password: ""
    });
    setShowEditEmployeeDialog(true);
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    try {
      const updateData = {
        full_name: editingEmployee.full_name,
        phone: editingEmployee.phone,
        email: editingEmployee.email || null,
        role: editingEmployee.role
      };
      if (editingEmployee.password) {
        updateData.password = editingEmployee.password;
      }
      
      await axios.put(`${API}/admin/employees/${editingEmployee.id}`, updateData, {
        headers: getAuthHeaders()
      });
      toast.success("פרטי העובד עודכנו בהצלחה!");
      setShowEditEmployeeDialog(false);
      setEditingEmployee({ id: "", full_name: "", phone: "", email: "", role: "", password: "" });
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בעדכון פרטי העובד";
      toast.error(message);
    }
  };

  const handleDeleteCertificate = async (certId) => {
    try {
      await axios.delete(`${API}/admin/certificates/${certId}`, {
        headers: getAuthHeaders()
      });
      toast.success("האישור נמחק בהצלחה");
      setShowDeleteCertConfirm(false);
      setCertToDelete(null);
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה במחיקת האישור";
      toast.error(message);
    }
  };

  const handleFileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
    });
  };

  const handleUploadSignature = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      toast.error("יש להעלות קובץ תמונה בלבד");
      return;
    }
    
    if (file.size > 500000) { // 500KB limit
      toast.error("גודל הקובץ חייב להיות פחות מ-500KB");
      return;
    }
    
    try {
      const base64 = await handleFileToBase64(file);
      await axios.post(
        `${API}/admin/employees/${selectedEmployee.id}/signature`,
        { signature: base64 },
        { headers: getAuthHeaders() }
      );
      toast.success("החתימה הועלתה בהצלחה!");
      setShowSignatureDialog(false);
      setSelectedEmployee(null);
      fetchData();
    } catch (error) {
      toast.error("שגיאה בהעלאת החתימה");
    }
  };

  const handleDeleteSignature = async (employeeId) => {
    if (!window.confirm("האם למחוק את החתימה?")) return;
    
    try {
      await axios.delete(`${API}/admin/employees/${employeeId}/signature`, {
        headers: getAuthHeaders()
      });
      toast.success("החתימה נמחקה בהצלחה");
      fetchData();
    } catch (error) {
      toast.error("שגיאה במחיקת החתימה");
    }
  };

  const handleUploadStamp = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      toast.error("יש להעלות קובץ תמונה בלבד");
      return;
    }
    
    if (file.size > 500000) {
      toast.error("גודל הקובץ חייב להיות פחות מ-500KB");
      return;
    }
    
    try {
      const base64 = await handleFileToBase64(file);
      await axios.post(
        `${API}/admin/council-stamp`,
        { stamp: base64 },
        { headers: getAuthHeaders() }
      );
      toast.success("חותמת הרשות הועלתה בהצלחה!");
      setShowStampDialog(false);
      fetchData();
    } catch (error) {
      toast.error("שגיאה בהעלאת החותמת");
    }
  };

  const handleDeleteStamp = async () => {
    if (!window.confirm("האם למחוק את חותמת הרשות?")) return;
    
    try {
      await axios.delete(`${API}/admin/council-stamp`, {
        headers: getAuthHeaders()
      });
      toast.success("החותמת נמחקה בהצלחה");
      setCouncilStamp(null);
    } catch (error) {
      toast.error("שגיאה במחיקת החותמת");
    }
  };

  const handleUploadLogo = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      toast.error("יש להעלות קובץ תמונה בלבד");
      return;
    }
    
    if (file.size > 500000) {
      toast.error("גודל הקובץ חייב להיות פחות מ-500KB");
      return;
    }
    
    try {
      const base64 = await handleFileToBase64(file);
      await axios.post(
        `${API}/admin/council-logo`,
        { logo: base64 },
        { headers: getAuthHeaders() }
      );
      toast.success("לוגו המועצה הועלה בהצלחה!");
      setShowLogoDialog(false);
      fetchData();
    } catch (error) {
      toast.error("שגיאה בהעלאת הלוגו");
    }
  };

  const handleDeleteLogo = async () => {
    if (!window.confirm("האם למחוק את לוגו המועצה?")) return;
    
    try {
      await axios.delete(`${API}/admin/council-logo`, {
        headers: getAuthHeaders()
      });
      toast.success("הלוגו נמחק בהצלחה");
      setCouncilLogo(null);
    } catch (error) {
      toast.error("שגיאה במחיקת הלוגו");
    }
  };

  // Year Transition Handler
  const handleYearTransition = async () => {
    try {
      const response = await axios.post(`${API}/admin/year-transition`, {}, {
        headers: getAuthHeaders()
      });
      toast.success(response.data.message);
      setShowYearTransitionDialog(false);
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה במעבר שנה";
      toast.error(message);
    }
  };

  // Export to Excel
  const handleExportExcel = async () => {
    try {
      const params = new URLSearchParams();
      if (reportStartDate) params.append("start_date", reportStartDate);
      if (reportEndDate) params.append("end_date", reportEndDate);
      
      const response = await axios.get(`${API}/admin/reports/export-excel?${params.toString()}`, {
        headers: getAuthHeaders(),
        responseType: "blob"
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `certificates_report_${new Date().toISOString().slice(0, 10)}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("הדוח יוצא בהצלחה!");
    } catch (error) {
      toast.error("שגיאה בייצוא הדוח");
    }
  };

  // Sort certificates
  const sortCertificates = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const getSortedCertificates = () => {
    return [...certificates].sort((a, b) => {
      let aVal = a[sortField] || "";
      let bVal = b[sortField] || "";
      
      if (sortDirection === "asc") {
        return aVal > bVal ? 1 : -1;
      }
      return aVal < bVal ? 1 : -1;
    });
  };

  // Registration approval handlers
  const handleApproveRegistration = async (userId) => {
    try {
      await axios.post(`${API}/admin/registrations/${userId}/approve`, {}, {
        headers: getAuthHeaders()
      });
      toast.success("הרישום אושר בהצלחה!");
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה באישור הרישום";
      toast.error(message);
    }
  };

  const handleRejectRegistration = async () => {
    if (!rejectingUser || !rejectionReason.trim()) {
      toast.error("נא להזין סיבת דחייה");
      return;
    }
    
    try {
      await axios.post(`${API}/admin/registrations/${rejectingUser.id}/reject`, 
        { reason: rejectionReason },
        { headers: getAuthHeaders() }
      );
      toast.success("הרישום נדחה בהצלחה");
      setShowRejectDialog(false);
      setRejectingUser(null);
      setRejectionReason("");
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בדחיית הרישום";
      toast.error(message);
    }
  };

  // Import residents from Excel
  const handleImportFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error("נא להעלות קובץ Excel בלבד");
      return;
    }
    
    setImportingFile(true);
    
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const base64 = event.target.result;
          const response = await axios.post(`${API}/admin/import-residents`, 
            { file_data: base64 },
            { headers: { ...getAuthHeaders(), "Content-Type": "application/json" } }
          );
          
          if (response.data.success_count > 0) {
            toast.success(response.data.message);
          }
          if (response.data.error_count > 0) {
            toast.warning(`${response.data.error_count} שורות נכשלו בייבוא`);
            response.data.errors.forEach(err => console.error(err));
          }
          fetchData();
        } catch (error) {
          const message = error.response?.data?.detail || "שגיאה בייבוא הקובץ";
          toast.error(message);
        } finally {
          setImportingFile(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (error) {
      toast.error("שגיאה בקריאת הקובץ");
      setImportingFile(false);
    }
    
    // Reset file input
    e.target.value = "";
  };

  const handleDownloadTemplate = async () => {
    try {
      const response = await axios.get(`${API}/admin/export-template`, {
        headers: getAuthHeaders(),
        responseType: "blob"
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "import_template.xlsx");
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast.error("שגיאה בהורדת התבנית");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-700"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Building2 className="h-8 w-8 text-teal-700" />
              <div>
                <h1 className="text-xl font-heebo font-bold text-slate-900">מועצה מקומית ע&apos;ג&apos;ר</h1>
                <p className="text-sm text-slate-500">ניהול מערכת</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Button 
                variant="outline" 
                onClick={() => navigate("/clerk")}
                data-testid="go-to-clerk-btn"
              >
                <ClipboardList className="h-4 w-4 ml-2" />
                עיבוד בקשות
              </Button>
              <div className="text-left">
                <p className="text-sm font-medium text-slate-900">{user?.full_name}</p>
                <p className="text-xs text-slate-500">מנהל מערכת</p>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={handleLogout}
                data-testid="logout-btn"
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            <Card className="bg-slate-900 text-white">
              <CardContent className="p-4 text-center">
                <FileText className="h-6 w-6 mx-auto mb-2 opacity-80" />
                <p className="text-2xl font-bold">{stats?.total_requests || 0}</p>
                <p className="text-xs opacity-70">סה&quot;כ בקשות</p>
              </CardContent>
            </Card>
            <Card className="bg-amber-500 text-white">
              <CardContent className="p-4 text-center">
                <Clock className="h-6 w-6 mx-auto mb-2 opacity-80" />
                <p className="text-2xl font-bold">{stats?.pending || 0}</p>
                <p className="text-xs opacity-70">ממתינות</p>
              </CardContent>
            </Card>
            <Card className="bg-emerald-600 text-white">
              <CardContent className="p-4 text-center">
                <CheckCircle className="h-6 w-6 mx-auto mb-2 opacity-80" />
                <p className="text-2xl font-bold">{stats?.approved || 0}</p>
                <p className="text-xs opacity-70">אושרו</p>
              </CardContent>
            </Card>
            <Card className="bg-red-500 text-white">
              <CardContent className="p-4 text-center">
                <XCircle className="h-6 w-6 mx-auto mb-2 opacity-80" />
                <p className="text-2xl font-bold">{stats?.rejected || 0}</p>
                <p className="text-xs opacity-70">נדחו</p>
              </CardContent>
            </Card>
            <Card className="bg-blue-600 text-white">
              <CardContent className="p-4 text-center">
                <Users className="h-6 w-6 mx-auto mb-2 opacity-80" />
                <p className="text-2xl font-bold">{stats?.total_residents || 0}</p>
                <p className="text-xs opacity-70">תושבים</p>
              </CardContent>
            </Card>
            <Card className="bg-teal-700 text-white">
              <CardContent className="p-4 text-center">
                <Users className="h-6 w-6 mx-auto mb-2 opacity-80" />
                <p className="text-2xl font-bold">{stats?.total_employees || 0}</p>
                <p className="text-xs opacity-70">עובדים</p>
              </CardContent>
            </Card>
            {/* Pending Registrations Card */}
            {stats?.pending_registrations > 0 && (
              <Card className="bg-purple-600 text-white col-span-2 md:col-span-1">
                <CardContent className="p-4 text-center">
                  <UserPlus className="h-6 w-6 mx-auto mb-2 opacity-80" />
                  <p className="text-2xl font-bold">{stats?.pending_registrations || 0}</p>
                  <p className="text-xs opacity-70">רישומים ממתינים</p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Tabs */}
          <Tabs defaultValue="employees" className="space-y-4">
            <TabsList className="grid w-full max-w-4xl grid-cols-5">
              <TabsTrigger value="employees" data-testid="employees-tab">
                <Users className="h-4 w-4 ml-2" />
                ניהול עובדים
              </TabsTrigger>
              <TabsTrigger value="registrations" data-testid="registrations-tab" className="relative">
                <UserPlus className="h-4 w-4 ml-2" />
                רישומים חדשים
                {pendingRegistrations.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {pendingRegistrations.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="stamps" data-testid="stamps-tab">
                <Stamp className="h-4 w-4 ml-2" />
                חותמות
              </TabsTrigger>
              <TabsTrigger value="certificates" data-testid="certificates-tab">
                <BarChart3 className="h-4 w-4 ml-2" />
                אישורים
              </TabsTrigger>
              <TabsTrigger value="reports" data-testid="reports-tab">
                <TrendingUp className="h-4 w-4 ml-2" />
                דוחות
              </TabsTrigger>
              <TabsTrigger value="settings" data-testid="settings-tab">
                <Settings className="h-4 w-4 ml-2" />
                הגדרות
              </TabsTrigger>
            </TabsList>

            {/* Employees Tab */}
            <TabsContent value="employees">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>ניהול עובדים</CardTitle>
                    <CardDescription>הוספה והסרה של פקידים ומנהלים</CardDescription>
                  </div>
                  <Button onClick={() => setShowAddEmployee(true)} data-testid="add-employee-btn">
                    <Plus className="h-4 w-4 ml-2" />
                    הוספת עובד
                  </Button>
                </CardHeader>
                <CardContent>
                  {employees.length === 0 ? (
                    <div className="text-center py-12">
                      <Users className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                      <p className="text-slate-500">אין עובדים במערכת</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>שם</TableHead>
                          <TableHead>תעודת זהות</TableHead>
                          <TableHead>טלפון</TableHead>
                          <TableHead>תפקיד</TableHead>
                          <TableHead>חתימה</TableHead>
                          <TableHead>פעולות</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {employees.map((employee) => (
                          <TableRow key={employee.id}>
                            <TableCell className="font-medium">{employee.full_name}</TableCell>
                            <TableCell dir="ltr">{employee.id_number}</TableCell>
                            <TableCell dir="ltr">{employee.phone}</TableCell>
                            <TableCell>
                              <Badge variant={employee.role === "admin" ? "default" : "secondary"}>
                                {employee.role === "admin" ? "מנהל" : "פקיד"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {employee.signature ? (
                                <div className="flex items-center gap-2">
                                  <img 
                                    src={employee.signature} 
                                    alt="חתימה" 
                                    className="h-8 max-w-16 object-contain border rounded"
                                  />
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-red-500"
                                    onClick={() => handleDeleteSignature(employee.id)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedEmployee(employee);
                                    setShowSignatureDialog(true);
                                  }}
                                  data-testid={`upload-signature-${employee.id}`}
                                >
                                  <Upload className="h-3 w-3 ml-1" />
                                  העלאת חתימה
                                </Button>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                                  onClick={() => handleEditEmployee(employee)}
                                  data-testid={`edit-employee-${employee.id}`}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                {employee.id !== user?.id && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                    onClick={() => {
                                      setEmployeeToDelete(employee);
                                      setShowDeleteConfirm(true);
                                    }}
                                    data-testid={`delete-employee-${employee.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Registrations Tab */}
            <TabsContent value="registrations">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <UserPlus className="h-5 w-5" />
                      רישומים ממתינים לאישור
                    </CardTitle>
                    <CardDescription>אישור או דחייה של תושבים חדשים שנרשמו למערכת</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={handleDownloadTemplate} data-testid="download-template-btn">
                      <Download className="h-4 w-4 ml-2" />
                      הורד תבנית
                    </Button>
                    <input
                      ref={importFileRef}
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                    <Button 
                      onClick={() => importFileRef.current?.click()}
                      disabled={importingFile}
                      data-testid="import-residents-btn"
                    >
                      <FileSpreadsheet className="h-4 w-4 ml-2" />
                      {importingFile ? "מייבא..." : "ייבוא מאקסל"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {pendingRegistrations.length === 0 ? (
                    <div className="text-center py-12">
                      <UserCheck className="h-12 w-12 text-emerald-300 mx-auto mb-4" />
                      <p className="text-slate-500">אין רישומים ממתינים לאישור</p>
                      <p className="text-sm text-slate-400 mt-2">כל התושבים החדשים אושרו</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>שם מלא</TableHead>
                            <TableHead>תעודת זהות</TableHead>
                            <TableHead>טלפון</TableHead>
                            <TableHead>אימייל</TableHead>
                            <TableHead>תאריך רישום</TableHead>
                            <TableHead>פעולות</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pendingRegistrations.map((reg) => (
                            <TableRow key={reg.id}>
                              <TableCell className="font-medium">{reg.full_name}</TableCell>
                              <TableCell dir="ltr">{reg.id_number}</TableCell>
                              <TableCell dir="ltr">{reg.phone}</TableCell>
                              <TableCell dir="ltr">{reg.email || "-"}</TableCell>
                              <TableCell>
                                {reg.created_at 
                                  ? new Date(reg.created_at).toLocaleDateString('he-IL')
                                  : "-"}
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700"
                                    onClick={() => handleApproveRegistration(reg.id)}
                                    data-testid={`approve-reg-${reg.id}`}
                                  >
                                    <UserCheck className="h-4 w-4 ml-1" />
                                    אישור
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => {
                                      setRejectingUser(reg);
                                      setShowRejectDialog(true);
                                    }}
                                    data-testid={`reject-reg-${reg.id}`}
                                  >
                                    <UserX className="h-4 w-4 ml-1" />
                                    דחייה
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Stamps & Signatures Tab */}
            <TabsContent value="stamps">
              <div className="grid md:grid-cols-3 gap-6">
                {/* Council Logo */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Image className="h-5 w-5 text-teal-700" />
                      לוגו המועצה
                    </CardTitle>
                    <CardDescription>
                      לוגו שיופיע בדף הראשי ובאישורים
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {councilLogo ? (
                      <div className="text-center space-y-4">
                        <div className="p-4 bg-slate-50 rounded-lg inline-block">
                          <img 
                            src={councilLogo} 
                            alt="לוגו המועצה" 
                            className="max-h-24 max-w-24 object-contain mx-auto"
                          />
                        </div>
                        <div className="flex gap-2 justify-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowLogoDialog(true)}
                          >
                            <Upload className="h-3 w-3 ml-1" />
                            החלפה
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleDeleteLogo}
                          >
                            <Trash2 className="h-3 w-3 ml-1" />
                            מחיקה
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <div className="w-16 h-16 border-2 border-dashed border-slate-300 rounded-lg mx-auto mb-3 flex items-center justify-center">
                          <Image className="h-8 w-8 text-slate-300" />
                        </div>
                        <p className="text-slate-500 text-sm mb-3">לא הועלה לוגו</p>
                        <Button size="sm" onClick={() => setShowLogoDialog(true)} data-testid="upload-logo-btn">
                          <Upload className="h-3 w-3 ml-1" />
                          העלאת לוגו
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Council Stamp */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Stamp className="h-5 w-5 text-teal-700" />
                      חותמת הרשות
                    </CardTitle>
                    <CardDescription>
                      חותמת רשמית לאישורים
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {councilStamp ? (
                      <div className="text-center space-y-4">
                        <div className="p-4 bg-slate-50 rounded-lg inline-block">
                          <img 
                            src={councilStamp} 
                            alt="חותמת הרשות" 
                            className="max-h-24 max-w-24 object-contain mx-auto"
                          />
                        </div>
                        <div className="flex gap-2 justify-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowStampDialog(true)}
                          >
                            <Upload className="h-3 w-3 ml-1" />
                            החלפה
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleDeleteStamp}
                          >
                            <Trash2 className="h-3 w-3 ml-1" />
                            מחיקה
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <div className="w-16 h-16 border-2 border-dashed border-slate-300 rounded-full mx-auto mb-3 flex items-center justify-center">
                          <Stamp className="h-8 w-8 text-slate-300" />
                        </div>
                        <p className="text-slate-500 text-sm mb-3">לא הועלתה חותמת</p>
                        <Button size="sm" onClick={() => setShowStampDialog(true)} data-testid="upload-stamp-btn">
                          <Upload className="h-3 w-3 ml-1" />
                          העלאת חותמת
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Signatures Overview */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Pen className="h-5 w-5 text-teal-700" />
                      חתימות עובדים
                    </CardTitle>
                    <CardDescription>
                      חתימות דיגיטליות לאישורים
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {employees.map((employee) => (
                        <div 
                          key={employee.id}
                          className="flex items-center justify-between p-2 bg-slate-50 rounded text-sm"
                        >
                          <span className="font-medium truncate">{employee.full_name}</span>
                          {employee.signature ? (
                            <Badge className="bg-emerald-100 text-emerald-700 text-[10px]">
                              <CheckCircle className="h-2 w-2 ml-1" />
                              יש
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-slate-500 text-[10px]">
                              אין
                            </Badge>
                          )}
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-slate-500 mt-2 text-center">
                      * העלאה בלשונית &quot;ניהול עובדים&quot;
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Digital Signature Info */}
              <Card className="mt-6 bg-blue-50 border-blue-200">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <FileText className="h-5 w-5 text-blue-700" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-blue-900">אודות חתימות דיגיטליות</h4>
                      <p className="text-sm text-blue-700 mt-1">
                        הלוגו יופיע בדף הראשי ובאישורים. החותמת והחתימות יופיעו על כל אישור שמונפק.
                        המערכת מציינת אוטומטית שהמסמך נחתם דיגיטלית.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Certificates Tab */}
            <TabsContent value="certificates">
              <Card>
                <CardHeader>
                  <CardTitle>אישורים שהונפקו</CardTitle>
                  <CardDescription>רשימת כל האישורים שאושרו</CardDescription>
                </CardHeader>
                <CardContent>
                  {certificates.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                      <p className="text-slate-500">עדיין לא הונפקו אישורים</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead 
                              className="cursor-pointer hover:bg-slate-100"
                              onClick={() => sortCertificates("certificate_number")}
                            >
                              <div className="flex items-center gap-1">
                                מספר אישור
                                <ArrowUpDown className="h-3 w-3" />
                              </div>
                            </TableHead>
                            <TableHead 
                              className="cursor-pointer hover:bg-slate-100"
                              onClick={() => sortCertificates("resident_name")}
                            >
                              <div className="flex items-center gap-1">
                                שם התושב
                                <ArrowUpDown className="h-3 w-3" />
                              </div>
                            </TableHead>
                            <TableHead>תעודת זהות</TableHead>
                            <TableHead 
                              className="cursor-pointer hover:bg-slate-100"
                              onClick={() => sortCertificates("processed_at")}
                            >
                              <div className="flex items-center gap-1">
                                תאריך הנפקה
                                <ArrowUpDown className="h-3 w-3" />
                              </div>
                            </TableHead>
                            <TableHead 
                              className="cursor-pointer hover:bg-slate-100"
                              onClick={() => sortCertificates("processed_by_name")}
                            >
                              <div className="flex items-center gap-1">
                                אושר ע&quot;י
                                <ArrowUpDown className="h-3 w-3" />
                              </div>
                            </TableHead>
                            <TableHead>פעולות</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {getSortedCertificates().map((cert) => (
                            <TableRow key={cert.id}>
                              <TableCell className="font-medium text-teal-700">
                                {cert.certificate_number}
                              </TableCell>
                              <TableCell>{cert.resident_name}</TableCell>
                              <TableCell dir="ltr">{cert.resident_id_number}</TableCell>
                              <TableCell>
                                {new Date(cert.processed_at).toLocaleDateString('he-IL')}
                              </TableCell>
                              <TableCell>{cert.processed_by_name}</TableCell>
                              <TableCell>
                                <div className="flex gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => navigate(`/certificate/${cert.id}`)}
                                    data-testid={`view-cert-${cert.id}`}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                    onClick={() => {
                                      setCertToDelete(cert);
                                      setShowDeleteCertConfirm(true);
                                    }}
                                    data-testid={`delete-cert-${cert.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Reports & Year Transition Tab */}
            <TabsContent value="reports">
              <div className="grid gap-6">
                {/* Clerk Statistics Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      סטטיסטיקות לפי עובד
                    </CardTitle>
                    <CardDescription>כמה אישורים הנפיק כל עובד</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {clerkStats.length === 0 ? (
                      <p className="text-slate-500 text-center py-4">אין נתונים זמינים</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>שם העובד</TableHead>
                              <TableHead>מספר אישורים</TableHead>
                              <TableHead>אישור אחרון</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {clerkStats.map((stat) => (
                              <TableRow key={stat._id}>
                                <TableCell className="font-medium">{stat.clerk_name || "לא ידוע"}</TableCell>
                                <TableCell>
                                  <Badge variant="secondary" className="bg-teal-100 text-teal-800">
                                    {stat.count} אישורים
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {stat.last_approval 
                                    ? new Date(stat.last_approval).toLocaleDateString('he-IL')
                                    : "-"}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Export Reports Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Download className="h-5 w-5" />
                      ייצוא דוחות
                    </CardTitle>
                    <CardDescription>ייצוא אישורים לקובץ Excel</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                      <div className="space-y-2">
                        <Label>מתאריך</Label>
                        <Input
                          type="date"
                          value={reportStartDate}
                          onChange={(e) => setReportStartDate(e.target.value)}
                          data-testid="report-start-date"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>עד תאריך</Label>
                        <Input
                          type="date"
                          value={reportEndDate}
                          onChange={(e) => setReportEndDate(e.target.value)}
                          data-testid="report-end-date"
                        />
                      </div>
                      <Button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700" data-testid="export-excel-btn">
                        <Download className="h-4 w-4 ml-2" />
                        ייצוא ל-Excel
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Year Transition Card */}
                <Card className="border-amber-200 bg-amber-50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-amber-800">
                      <Calendar className="h-5 w-5" />
                      מעבר שנה
                    </CardTitle>
                    <CardDescription className="text-amber-700">
                      התחלת מספור אישורים מחדש לשנה הבאה
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {/* Year Sequences List */}
                      {yearSequences.length > 0 && (
                        <div className="bg-white rounded-lg p-4 border border-amber-200">
                          <h4 className="font-medium mb-2">היסטוריית מספור:</h4>
                          <div className="flex flex-wrap gap-2">
                            {yearSequences.map((seq) => (
                              <Badge key={seq.year} variant="outline" className="bg-white">
                                שנת {seq.year}: {seq.count} אישורים
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-amber-700">
                            לחיצה על הכפתור תיצור רצף מספור חדש לשנה הבאה.
                          </p>
                          <p className="text-xs text-amber-600 mt-1">
                            האישורים יתחילו מחדש ממספר 1/{new Date().getFullYear() + 1}
                          </p>
                        </div>
                        <Button 
                          onClick={() => setShowYearTransitionDialog(true)}
                          className="bg-amber-600 hover:bg-amber-700"
                          data-testid="year-transition-btn"
                        >
                          <RefreshCw className="h-4 w-4 ml-2" />
                          מעבר לשנה {new Date().getFullYear() + 1}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Settings Tab */}
            <TabsContent value="settings">
              <div className="grid gap-6">
                {/* Notification Settings Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Bell className="h-5 w-5" />
                      הגדרות התראות
                    </CardTitle>
                    <CardDescription>ניהול ערוצי ההתראות במערכת</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Channels */}
                    <div className="space-y-4">
                      <h4 className="font-medium text-sm text-slate-700">ערוצי התראות</h4>
                      
                      <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Mail className="h-5 w-5 text-blue-600" />
                          <div>
                            <p className="font-medium">אימייל</p>
                            <p className="text-sm text-slate-500">שליחת התראות במייל</p>
                          </div>
                        </div>
                        <Switch 
                          checked={notificationSettings.email_enabled}
                          onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, email_enabled: checked }))}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <MessageCircle className="h-5 w-5 text-green-600" />
                          <div>
                            <p className="font-medium">WhatsApp</p>
                            <p className="text-sm text-slate-500">
                              {notificationSettings.twilio_configured 
                                ? "שליחת התראות ב-WhatsApp"
                                : "לא מוגדר - נדרש הגדרת Twilio"}
                            </p>
                          </div>
                        </div>
                        <Switch 
                          checked={notificationSettings.whatsapp_enabled}
                          onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, whatsapp_enabled: checked }))}
                          disabled={!notificationSettings.twilio_configured}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Bell className="h-5 w-5 text-purple-600" />
                          <div>
                            <p className="font-medium">Push Notifications</p>
                            <p className="text-sm text-slate-500">התראות בדפדפן</p>
                          </div>
                        </div>
                        <Switch 
                          checked={notificationSettings.push_enabled}
                          onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, push_enabled: checked }))}
                        />
                      </div>
                    </div>

                    {/* Notification Types */}
                    <div className="space-y-4 pt-4 border-t">
                      <h4 className="font-medium text-sm text-slate-700">סוגי התראות</h4>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm">התראה בעת אישור בקשה</span>
                        <Switch 
                          checked={notificationSettings.notify_on_certificate_approved}
                          onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, notify_on_certificate_approved: checked }))}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm">התראה בעת דחיית בקשה</span>
                        <Switch 
                          checked={notificationSettings.notify_on_certificate_rejected}
                          onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, notify_on_certificate_rejected: checked }))}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm">התראה בעת אישור רישום</span>
                        <Switch 
                          checked={notificationSettings.notify_on_registration_approved}
                          onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, notify_on_registration_approved: checked }))}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm">התראה לפקידים על בקשה חדשה</span>
                        <Switch 
                          checked={notificationSettings.notify_on_new_request}
                          onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, notify_on_new_request: checked }))}
                        />
                      </div>
                    </div>

                    <Button 
                      onClick={handleSaveNotificationSettings}
                      disabled={savingSettings}
                      className="w-full"
                    >
                      {savingSettings ? "שומר..." : "שמור הגדרות"}
                    </Button>
                  </CardContent>
                </Card>

                {/* WhatsApp Configuration Info */}
                {!notificationSettings.twilio_configured && (
                  <Card className="border-amber-200 bg-amber-50">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-amber-800 text-base">
                        <MessageCircle className="h-5 w-5" />
                        הגדרת WhatsApp (Twilio)
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-amber-700">
                      <p className="mb-2">כדי להפעיל התראות WhatsApp, יש להוסיף את המשתנים הבאים ל-.env:</p>
                      <ul className="list-disc list-inside space-y-1 bg-white p-3 rounded border border-amber-200 font-mono text-xs">
                        <li>TWILIO_ACCOUNT_SID</li>
                        <li>TWILIO_AUTH_TOKEN</li>
                        <li>TWILIO_WHATSAPP_NUMBER</li>
                      </ul>
                      <p className="mt-2">ניתן להירשם בחינם ב-<a href="https://www.twilio.com" target="_blank" rel="noopener noreferrer" className="underline">twilio.com</a></p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </motion.div>
      </main>

      {/* Year Transition Confirmation Dialog */}
      <AlertDialog open={showYearTransitionDialog} onOpenChange={setShowYearTransitionDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>אישור מעבר שנה</AlertDialogTitle>
            <AlertDialogDescription>
              האם אתה בטוח שברצונך לבצע מעבר לשנת {new Date().getFullYear() + 1}?
              <br /><br />
              פעולה זו תיצור רצף מספור חדש והאישורים החדשים יתחילו מ-1/{new Date().getFullYear() + 1}.
              <br /><br />
              <strong>שים לב:</strong> פעולה זו אינה ניתנת לביטול.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
            <AlertDialogAction
              className="bg-amber-600 hover:bg-amber-700"
              onClick={handleYearTransition}
              data-testid="confirm-year-transition-btn"
            >
              אישור מעבר שנה
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Registration Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-600">דחיית רישום</DialogTitle>
            <DialogDescription>
              האם אתה בטוח שברצונך לדחות את הרישום של <strong>{rejectingUser?.full_name}</strong>?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rejection_reason">סיבת הדחייה *</Label>
              <Input
                id="rejection_reason"
                placeholder="נא להזין את סיבת הדחייה"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                data-testid="rejection-reason-input"
              />
            </div>
            <p className="text-sm text-slate-500">
              התושב יקבל הודעה במייל עם סיבת הדחייה והרישום יימחק מהמערכת.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowRejectDialog(false);
              setRejectingUser(null);
              setRejectionReason("");
            }}>
              ביטול
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleRejectRegistration}
              data-testid="confirm-reject-btn"
            >
              דחייה
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Employee Dialog */}
      <Dialog open={showAddEmployee} onOpenChange={setShowAddEmployee}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>הוספת עובד חדש</DialogTitle>
            <DialogDescription>
              הזינו את פרטי העובד החדש
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleAddEmployee} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emp_id_number">תעודת זהות</Label>
                <Input
                  id="emp_id_number"
                  data-testid="new-employee-id-input"
                  value={newEmployee.id_number}
                  onChange={(e) => setNewEmployee(prev => ({ ...prev, id_number: e.target.value }))}
                  required
                  dir="ltr"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emp_full_name">שם מלא</Label>
                <Input
                  id="emp_full_name"
                  data-testid="new-employee-name-input"
                  value={newEmployee.full_name}
                  onChange={(e) => setNewEmployee(prev => ({ ...prev, full_name: e.target.value }))}
                  required
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emp_phone">טלפון</Label>
                <Input
                  id="emp_phone"
                  data-testid="new-employee-phone-input"
                  value={newEmployee.phone}
                  onChange={(e) => setNewEmployee(prev => ({ ...prev, phone: e.target.value }))}
                  required
                  dir="ltr"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emp_email">אימייל</Label>
                <Input
                  id="emp_email"
                  data-testid="new-employee-email-input"
                  type="email"
                  value={newEmployee.email}
                  onChange={(e) => setNewEmployee(prev => ({ ...prev, email: e.target.value }))}
                  dir="ltr"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emp_password">סיסמה</Label>
                <Input
                  id="emp_password"
                  data-testid="new-employee-password-input"
                  type="password"
                  value={newEmployee.password}
                  onChange={(e) => setNewEmployee(prev => ({ ...prev, password: e.target.value }))}
                  required
                  dir="ltr"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emp_role">תפקיד</Label>
                <Select
                  value={newEmployee.role}
                  onValueChange={(value) => setNewEmployee(prev => ({ ...prev, role: value }))}
                >
                  <SelectTrigger data-testid="new-employee-role-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clerk">פקיד</SelectItem>
                    <SelectItem value="admin">מנהל</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setShowAddEmployee(false)}>
                ביטול
              </Button>
              <Button type="submit" disabled={addingEmployee} data-testid="submit-new-employee-btn">
                {addingEmployee ? "מוסיף..." : "הוספת עובד"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upload Signature Dialog */}
      <Dialog open={showSignatureDialog} onOpenChange={setShowSignatureDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>העלאת חתימה</DialogTitle>
            <DialogDescription>
              העלו תמונה של חתימת העובד {selectedEmployee?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center">
              <Pen className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 mb-4">גררו קובץ לכאן או לחצו לבחירה</p>
              <input
                ref={signatureInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadSignature}
                className="hidden"
              />
              <Button variant="outline" onClick={() => signatureInputRef.current?.click()}>
                <Upload className="h-4 w-4 ml-2" />
                בחירת קובץ
              </Button>
              <p className="text-xs text-slate-400 mt-2">PNG, JPG עד 500KB</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Stamp Dialog */}
      <Dialog open={showStampDialog} onOpenChange={setShowStampDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>העלאת חותמת הרשות</DialogTitle>
            <DialogDescription>
              העלו תמונה של חותמת המועצה המקומית
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center">
              <Stamp className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 mb-4">גררו קובץ לכאן או לחצו לבחירה</p>
              <input
                ref={stampInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadStamp}
                className="hidden"
              />
              <Button variant="outline" onClick={() => stampInputRef.current?.click()}>
                <Upload className="h-4 w-4 ml-2" />
                בחירת קובץ
              </Button>
              <p className="text-xs text-slate-400 mt-2">PNG, JPG עד 500KB (מומלץ רקע שקוף)</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Logo Dialog */}
      <Dialog open={showLogoDialog} onOpenChange={setShowLogoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>העלאת לוגו המועצה</DialogTitle>
            <DialogDescription>
              העלו את הלוגו הרשמי של המועצה
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center">
              <Image className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 mb-4">גררו קובץ לכאן או לחצו לבחירה</p>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadLogo}
                className="hidden"
              />
              <Button variant="outline" onClick={() => logoInputRef.current?.click()}>
                <Upload className="h-4 w-4 ml-2" />
                בחירת קובץ
              </Button>
              <p className="text-xs text-slate-400 mt-2">PNG, JPG עד 500KB (מומלץ רקע שקוף)</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Employee Dialog */}
      <Dialog open={showEditEmployeeDialog} onOpenChange={setShowEditEmployeeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>עריכת פרטי עובד</DialogTitle>
            <DialogDescription>
              עדכון פרטי העובד במערכת
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateEmployee} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_full_name">שם מלא</Label>
                <Input
                  id="edit_full_name"
                  data-testid="edit-employee-name-input"
                  value={editingEmployee.full_name}
                  onChange={(e) => setEditingEmployee(prev => ({ ...prev, full_name: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_phone">טלפון</Label>
                <Input
                  id="edit_phone"
                  data-testid="edit-employee-phone-input"
                  value={editingEmployee.phone}
                  onChange={(e) => setEditingEmployee(prev => ({ ...prev, phone: e.target.value }))}
                  required
                  dir="ltr"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_email">אימייל</Label>
                <Input
                  id="edit_email"
                  data-testid="edit-employee-email-input"
                  type="email"
                  value={editingEmployee.email}
                  onChange={(e) => setEditingEmployee(prev => ({ ...prev, email: e.target.value }))}
                  dir="ltr"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_role">תפקיד</Label>
                <Select
                  value={editingEmployee.role}
                  onValueChange={(value) => setEditingEmployee(prev => ({ ...prev, role: value }))}
                >
                  <SelectTrigger data-testid="edit-employee-role-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clerk">פקיד</SelectItem>
                    <SelectItem value="admin">מנהל</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit_password">סיסמה חדשה (השאר ריק אם אין שינוי)</Label>
              <Input
                id="edit_password"
                data-testid="edit-employee-password-input"
                type="password"
                value={editingEmployee.password}
                onChange={(e) => setEditingEmployee(prev => ({ ...prev, password: e.target.value }))}
                placeholder="הזן סיסמה חדשה אם רוצה לשנות"
                dir="ltr"
              />
            </div>
            
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowEditEmployeeDialog(false)}>
                ביטול
              </Button>
              <Button type="submit" data-testid="save-employee-btn">
                שמירה
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Employee Confirmation Dialog */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>האם אתה בטוח?</AlertDialogTitle>
            <AlertDialogDescription>
              פעולה זו תמחק את העובד <strong>{employeeToDelete?.full_name}</strong> מהמערכת. 
              לא ניתן לבטל פעולה זו.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => handleDeleteEmployee(employeeToDelete?.id)}
              data-testid="confirm-delete-employee-btn"
            >
              מחיקה
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Certificate Confirmation Dialog */}
      <AlertDialog open={showDeleteCertConfirm} onOpenChange={setShowDeleteCertConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>האם אתה בטוח?</AlertDialogTitle>
            <AlertDialogDescription>
              פעולה זו תמחק את אישור מספר <strong>{certToDelete?.certificate_number}</strong> עבור {certToDelete?.resident_name}. 
              לא ניתן לבטל פעולה זו.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => handleDeleteCertificate(certToDelete?.id)}
              data-testid="confirm-delete-cert-btn"
            >
              מחיקה
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminDashboard;
