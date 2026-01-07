import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { 
  Building2, LogOut, FileText, Clock, CheckCircle, XCircle, 
  Plus, Eye, Download, User, Calendar, MapPin, Phone
} from "lucide-react";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ResidentDashboard = () => {
  const { user, logout, getAuthHeaders } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      const response = await axios.get(`${API}/requests/my`, {
        headers: getAuthHeaders()
      });
      setRequests(response.data);
    } catch (error) {
      toast.error("שגיאה בטעינת הבקשות");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRequest = async () => {
    setSubmitting(true);
    try {
      await axios.post(`${API}/requests`, 
        { purpose: "אישור תושבות לצורכי מס" },
        { headers: getAuthHeaders() }
      );
      toast.success("הבקשה נשלחה בהצלחה!");
      fetchRequests();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בשליחת הבקשה";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "pending":
        return <Badge className="status-pending"><Clock className="h-3 w-3 ml-1" /> ממתין לטיפול</Badge>;
      case "approved":
        return <Badge className="status-approved"><CheckCircle className="h-3 w-3 ml-1" /> אושר</Badge>;
      case "rejected":
        return <Badge className="status-rejected"><XCircle className="h-3 w-3 ml-1" /> נדחה</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const hasPendingRequest = requests.some(r => r.status === "pending");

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
                <p className="text-sm text-slate-500">מערכת אישורי תושבות</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-left">
                <p className="text-sm font-medium text-slate-900">{user?.full_name}</p>
                <p className="text-xs text-slate-500">ת.ז: {user?.id_number}</p>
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
          {/* Welcome Card */}
          <Card className="mb-8 bg-gradient-to-br from-teal-700 to-teal-800 text-white border-0">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-heebo font-bold mb-2">שלום, {user?.full_name}!</h2>
                  <p className="text-teal-100">ברוכים הבאים למערכת אישורי התושבות</p>
                </div>
                <Button 
                  onClick={handleCreateRequest}
                  disabled={submitting || hasPendingRequest}
                  data-testid="create-request-btn"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold"
                  size="lg"
                >
                  <Plus className="ml-2 h-5 w-5" />
                  {hasPendingRequest ? "יש בקשה ממתינה" : "בקשה לאישור תושבות"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* User Info Card */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-teal-700" />
                הפרטים שלי
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <User className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">תעודת זהות</p>
                    <p className="font-medium" dir="ltr">{user?.id_number}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <Phone className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">טלפון</p>
                    <p className="font-medium" dir="ltr">{user?.phone}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <MapPin className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">כתובת</p>
                    <p className="font-medium">{user?.address || "כפר ע'ג'ר"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <Calendar className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">תושב מתאריך</p>
                    <p className="font-medium" dir="ltr">{user?.residence_start_date}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Requests List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-teal-700" />
                הבקשות שלי
              </CardTitle>
              <CardDescription>
                צפייה בכל הבקשות לאישורי תושבות
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-700 mx-auto"></div>
                  <p className="text-slate-500 mt-2">טוען...</p>
                </div>
              ) : requests.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500">עדיין לא שלחת בקשות</p>
                  <p className="text-sm text-slate-400">לחצו על "בקשה לאישור תושבות" כדי להתחיל</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {requests.map((request, index) => (
                    <motion.div
                      key={request.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-50 rounded-lg gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            {getStatusBadge(request.status)}
                            {request.certificate_number && (
                              <span className="text-sm text-slate-500">
                                מספר אישור: {request.certificate_number}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-slate-600">
                            תאריך בקשה: {new Date(request.created_at).toLocaleDateString('he-IL')}
                          </p>
                          {request.processed_at && (
                            <p className="text-sm text-slate-600">
                              טופל בתאריך: {new Date(request.processed_at).toLocaleDateString('he-IL')}
                              {request.processed_by_name && ` ע"י ${request.processed_by_name}`}
                            </p>
                          )}
                          {request.rejection_reason && (
                            <p className="text-sm text-red-600 mt-1">
                              סיבת דחייה: {request.rejection_reason}
                            </p>
                          )}
                        </div>
                        {request.status === "approved" && (
                          <div className="flex gap-2">
                            <Link to={`/certificate/${request.id}`}>
                              <Button variant="outline" size="sm" data-testid={`view-certificate-${request.id}`}>
                                <Eye className="h-4 w-4 ml-1" />
                                צפייה
                              </Button>
                            </Link>
                            <a 
                              href={`${API}/certificate/${request.id}/pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button size="sm" data-testid={`download-certificate-${request.id}`}>
                                <Download className="h-4 w-4 ml-1" />
                                הורדה
                              </Button>
                            </a>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
};

export default ResidentDashboard;
