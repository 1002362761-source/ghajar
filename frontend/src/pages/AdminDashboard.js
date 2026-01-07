import { useState, useEffect } from "react";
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
} from "../components/ui/dialog";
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
  Plus, Trash2, ClipboardList, BarChart3, Eye
} from "lucide-react";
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
      const [statsRes, employeesRes, certsRes] = await Promise.all([
        axios.get(`${API}/admin/stats`, { headers: getAuthHeaders() }),
        axios.get(`${API}/admin/employees`, { headers: getAuthHeaders() }),
        axios.get(`${API}/admin/all-certificates`, { headers: getAuthHeaders() })
      ]);
      setStats(statsRes.data);
      setEmployees(employeesRes.data);
      setCertificates(certsRes.data);
    } catch (error) {
      toast.error("שגיאה בטעינת הנתונים");
    } finally {
      setLoading(false);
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
    if (!window.confirm("האם אתה בטוח שברצונך להסיר עובד זה?")) return;
    
    try {
      await axios.delete(`${API}/admin/employees/${employeeId}`, {
        headers: getAuthHeaders()
      });
      toast.success("העובד הוסר בהצלחה");
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בהסרת עובד";
      toast.error(message);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "pending":
        return <Badge className="status-pending">ממתין</Badge>;
      case "approved":
        return <Badge className="status-approved">אושר</Badge>;
      case "rejected":
        return <Badge className="status-rejected">נדחה</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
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
                <h1 className="text-xl font-heebo font-bold text-slate-900">מועצה מקומית ע'ג'ר</h1>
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
                <p className="text-xs opacity-70">סה"כ בקשות</p>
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
          </div>

          {/* Tabs */}
          <Tabs defaultValue="employees" className="space-y-4">
            <TabsList className="grid w-full max-w-lg grid-cols-2">
              <TabsTrigger value="employees" data-testid="employees-tab">
                <Users className="h-4 w-4 ml-2" />
                ניהול עובדים
              </TabsTrigger>
              <TabsTrigger value="certificates" data-testid="certificates-tab">
                <BarChart3 className="h-4 w-4 ml-2" />
                אישורים שהונפקו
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
                              {employee.id !== user?.id && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                  onClick={() => handleDeleteEmployee(employee.id)}
                                  data-testid={`delete-employee-${employee.id}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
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
                            <TableHead>מספר אישור</TableHead>
                            <TableHead>שם התושב</TableHead>
                            <TableHead>תעודת זהות</TableHead>
                            <TableHead>תאריך הנפקה</TableHead>
                            <TableHead>אושר ע"י</TableHead>
                            <TableHead>פעולות</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {certificates.map((cert) => (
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
          </Tabs>
        </motion.div>
      </main>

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
    </div>
  );
};

export default AdminDashboard;
