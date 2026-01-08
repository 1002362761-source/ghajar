import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Checkbox } from "../components/ui/checkbox";
import { Label } from "../components/ui/label";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { toast } from "sonner";
import { 
  Building2, LogOut, FileText, Clock, CheckCircle, XCircle, 
  User, Calendar, MapPin, ClipboardList, LayoutDashboard, Printer, Eye, Download,
  TrendingUp, Award
} from "lucide-react";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ClerkDashboard = () => {
  const { user, logout, getAuthHeaders } = useAuth();
  const navigate = useNavigate();
  const [pendingRequests, setPendingRequests] = useState([]);
  const [myProcessed, setMyProcessed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [myStats, setMyStats] = useState(null);
  
  const [verifications, setVerifications] = useState({
    arnona_verified: false,
    id_card_verified: false,
    children_education_verified: false,
    rent_contract_verified: false,
    water_bill_verified: false,
    electricity_bill_verified: false,
    other_verified: false,
    other_details: ""
  });
  const [residenceDates, setResidenceDates] = useState({
    start_date: "",
    end_date: "",
    until_present: true
  });
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [pendingRes, processedRes, statsRes] = await Promise.all([
        axios.get(`${API}/requests/pending`, { headers: getAuthHeaders() }),
        axios.get(`${API}/requests/processed-by-me`, { headers: getAuthHeaders() }),
        axios.get(`${API}/clerk/my-stats`, { headers: getAuthHeaders() }).catch(() => ({ data: null }))
      ]);
      setPendingRequests(pendingRes.data);
      setMyProcessed(processedRes.data);
      setMyStats(statsRes.data);
    } catch (error) {
      toast.error("שגיאה בטעינת הנתונים");
    } finally {
      setLoading(false);
    }
  };

  const loadResidentSettings = async (residentId, request) => {
    setLoadingSettings(true);
    try {
      const response = await axios.get(`${API}/resident/${residentId}/settings`, {
        headers: getAuthHeaders()
      });
      
      if (response.data && Object.keys(response.data).length > 0) {
        // Load saved verification settings
        setVerifications({
          arnona_verified: response.data.arnona_verified || false,
          id_card_verified: response.data.id_card_verified || false,
          children_education_verified: response.data.children_education_verified || false,
          rent_contract_verified: response.data.rent_contract_verified || false,
          water_bill_verified: response.data.water_bill_verified || false,
          electricity_bill_verified: response.data.electricity_bill_verified || false,
          other_verified: response.data.other_verified || false,
          other_details: response.data.other_details || ""
        });
        toast.info("הסימונים הקודמים נטענו אוטומטית");
      }
    } catch (error) {
      // No saved settings, use defaults
    } finally {
      setLoadingSettings(false);
    }
    
    // Set residence dates from request
    setResidenceDates({
      start_date: request.residence_start_date || "",
      end_date: request.residence_end_date || "",
      until_present: !request.residence_end_date
    });
  };

  const handleSelectRequest = async (request) => {
    setSelectedRequest(request);
    resetForm();
    await loadResidentSettings(request.resident_id, request);
  };

  const handleProcess = async (status) => {
    if (!selectedRequest) return;
    
    if (status === "approved") {
      const hasAtLeastOne = Object.entries(verifications)
        .filter(([key]) => key !== "other_details")
        .some(([, value]) => value === true);
      
      if (!hasAtLeastOne) {
        toast.error("יש לסמן לפחות אפשרות אימות אחת");
        return;
      }
    }
    
    if (status === "rejected" && !rejectionReason.trim()) {
      toast.error("יש לציין סיבת דחייה");
      return;
    }
    
    setProcessing(true);
    try {
      const response = await axios.put(
        `${API}/requests/${selectedRequest.id}/process`,
        {
          ...verifications,
          status,
          rejection_reason: status === "rejected" ? rejectionReason : null,
          residence_start_date: residenceDates.start_date,
          residence_end_date: residenceDates.until_present ? null : residenceDates.end_date
        },
        { headers: getAuthHeaders() }
      );
      
      if (status === "approved") {
        toast.success(`הבקשה אושרה בהצלחה! מספר אישור: ${response.data.certificate_number}`);
        if (response.data.email_sent) {
          toast.info("התראה נשלחה למייל התושב");
        }
      } else {
        toast.success("הבקשה נדחתה");
      }
      
      setSelectedRequest(null);
      resetForm();
      fetchData();
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בעיבוד הבקשה";
      toast.error(message);
    } finally {
      setProcessing(false);
    }
  };

  const handlePrintCertificate = async (requestId) => {
    try {
      const response = await axios.get(`${API}/certificate/${requestId}/html`, {
        headers: getAuthHeaders(),
        responseType: 'text'
      });
      
      const printWindow = window.open('', '_blank', 'width=800,height=1000');
      printWindow.document.write(response.data);
      printWindow.document.close();
      
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
        }, 1000);
      };
      
      toast.success("האישור נפתח להדפסה");
    } catch (error) {
      toast.error("שגיאה בהכנת האישור להדפסה");
    }
  };

  const resetForm = () => {
    setVerifications({
      arnona_verified: false,
      id_card_verified: false,
      children_education_verified: false,
      rent_contract_verified: false,
      water_bill_verified: false,
      electricity_bill_verified: false,
      other_verified: false,
      other_details: ""
    });
    setResidenceDates({
      start_date: "",
      end_date: "",
      until_present: true
    });
    setRejectionReason("");
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "pending":
        return <Badge className="status-pending"><Clock className="h-3 w-3 ml-1" /> ממתין</Badge>;
      case "approved":
        return <Badge className="status-approved"><CheckCircle className="h-3 w-3 ml-1" /> אושר</Badge>;
      case "rejected":
        return <Badge className="status-rejected"><XCircle className="h-3 w-3 ml-1" /> נדחה</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const verificationOptions = [
    { key: "arnona_verified", label: "כרטסת המסים (ארנונה) של הרשות" },
    { key: "id_card_verified", label: "הרישום בתעודת הזהות" },
    { key: "children_education_verified", label: "ילדי המבקש לומדים במוסד חינוכי ביישוב" },
    { key: "rent_contract_verified", label: "חוזה שכירות דירה/בית" },
    { key: "water_bill_verified", label: "חשבון מים" },
    { key: "electricity_bill_verified", label: "חשבון חשמל" },
    { key: "other_verified", label: "אחר" }
  ];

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
                <p className="text-sm text-slate-500">מערכת ניהול אישורים - פקיד</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {user?.role === "admin" && (
                <Button 
                  variant="outline" 
                  onClick={() => navigate("/admin")}
                  data-testid="go-to-admin-btn"
                >
                  <LayoutDashboard className="h-4 w-4 ml-2" />
                  ניהול מערכת
                </Button>
              )}
              <div className="text-left">
                <p className="text-sm font-medium text-slate-900">{user?.full_name}</p>
                <p className="text-xs text-slate-500">{user?.role === "admin" ? "מנהל" : "פקיד"}</p>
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
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
            <Card className="bg-amber-50 border-amber-200">
              <CardContent className="p-4 text-center">
                <Clock className="h-8 w-8 text-amber-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-amber-700">{pendingRequests.length}</p>
                <p className="text-sm text-amber-600">ממתינים לטיפול</p>
              </CardContent>
            </Card>
            <Card className="bg-emerald-50 border-emerald-200">
              <CardContent className="p-4 text-center">
                <CheckCircle className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-emerald-700">
                  {myProcessed.filter(r => r.status === "approved").length}
                </p>
                <p className="text-sm text-emerald-600">אושרו על ידי</p>
              </CardContent>
            </Card>
            <Card className="bg-red-50 border-red-200">
              <CardContent className="p-4 text-center">
                <XCircle className="h-8 w-8 text-red-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-red-700">
                  {myProcessed.filter(r => r.status === "rejected").length}
                </p>
                <p className="text-sm text-red-600">נדחו על ידי</p>
              </CardContent>
            </Card>
            <Card className="bg-teal-50 border-teal-200">
              <CardContent className="p-4 text-center">
                <FileText className="h-8 w-8 text-teal-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-teal-700">{myProcessed.length}</p>
                <p className="text-sm text-teal-600">סה״כ טופלו</p>
              </CardContent>
            </Card>
            {/* My Statistics Card */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-4 text-center">
                <Award className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-blue-700">{myStats?.total_approved || 0}</p>
                <p className="text-sm text-blue-600">סה״כ הנפקתי</p>
                {myStats && (
                  <p className="text-xs text-blue-500 mt-1">
                    השנה: {myStats.this_year} | החודש: {myStats.this_month}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="pending" className="space-y-4">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="pending" data-testid="pending-tab">
                <Clock className="h-4 w-4 ml-2" />
                ממתינים ({pendingRequests.length})
              </TabsTrigger>
              <TabsTrigger value="processed" data-testid="processed-tab">
                <ClipboardList className="h-4 w-4 ml-2" />
                טופלו על ידי ({myProcessed.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="pending">
              <Card>
                <CardHeader>
                  <CardTitle>בקשות ממתינות לטיפול</CardTitle>
                  <CardDescription>לחצו על בקשה כדי לעבד אותה</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-700 mx-auto"></div>
                    </div>
                  ) : pendingRequests.length === 0 ? (
                    <div className="text-center py-12">
                      <CheckCircle className="h-12 w-12 text-emerald-300 mx-auto mb-4" />
                      <p className="text-slate-500">אין בקשות ממתינות</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pendingRequests.map((request) => (
                        <div
                          key={request.id}
                          onClick={() => handleSelectRequest(request)}
                          className="p-4 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors"
                          data-testid={`pending-request-${request.id}`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-slate-900">{request.resident_name}</p>
                              <p className="text-sm text-slate-500">ת.ז: {request.resident_id_number}</p>
                            </div>
                            <div className="text-left">
                              {getStatusBadge(request.status)}
                              <p className="text-xs text-slate-400 mt-1">
                                {new Date(request.created_at).toLocaleDateString('he-IL')}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="processed">
              <Card>
                <CardHeader>
                  <CardTitle>בקשות שטופלו על ידי</CardTitle>
                  <CardDescription>ניתן להדפיס אישורים שאושרו</CardDescription>
                </CardHeader>
                <CardContent>
                  {myProcessed.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                      <p className="text-slate-500">עדיין לא טיפלת בבקשות</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {myProcessed.map((request) => (
                        <div
                          key={request.id}
                          className="p-4 bg-slate-50 rounded-lg"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-slate-900">{request.resident_name}</p>
                              <p className="text-sm text-slate-500">ת.ז: {request.resident_id_number}</p>
                              {request.certificate_number && (
                                <p className="text-sm text-teal-600 font-medium">אישור מס&apos; {request.certificate_number}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-left">
                                {getStatusBadge(request.status)}
                                <p className="text-xs text-slate-400 mt-1">
                                  {new Date(request.processed_at).toLocaleDateString('he-IL')}
                                </p>
                              </div>
                              {request.status === "approved" && (
                                <div className="flex gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => navigate(`/certificate/${request.id}`)}
                                    data-testid={`view-cert-${request.id}`}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => handlePrintCertificate(request.id)}
                                    data-testid={`print-cert-${request.id}`}
                                  >
                                    <Printer className="h-4 w-4 ml-1" />
                                    הדפסה
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </motion.div>
      </main>

      {/* Process Dialog */}
      <Dialog open={!!selectedRequest} onOpenChange={() => { setSelectedRequest(null); resetForm(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>עיבוד בקשת אישור תושבות</DialogTitle>
            <DialogDescription>
              סמנו את אמצעי האימות, עדכנו תאריכים במידת הצורך, ואשרו או דחו את הבקשה
            </DialogDescription>
          </DialogHeader>
          
          {selectedRequest && (
            <div className="space-y-6">
              {/* Resident Info */}
              <Card>
                <CardContent className="p-4">
                  <h4 className="font-semibold mb-3 flex items-center gap-2">
                    <User className="h-4 w-4" />
                    פרטי התושב
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-slate-500">שם:</span>
                      <span className="mr-2 font-medium">{selectedRequest.resident_name}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">ת.ז:</span>
                      <span className="mr-2 font-medium" dir="ltr">{selectedRequest.resident_id_number}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">כתובת:</span>
                      <span className="mr-2 font-medium">{selectedRequest.resident_address}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">שנת לידה:</span>
                      <span className="mr-2 font-medium">{selectedRequest.resident_birth_year}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Residence Dates - Editable */}
              <Card className="border-teal-200 bg-teal-50/50">
                <CardContent className="p-4">
                  <h4 className="font-semibold mb-3 flex items-center gap-2 text-teal-700">
                    <Calendar className="h-4 w-4" />
                    תאריכי תושבות (ניתן לעריכה)
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="start_date">מתאריך</Label>
                      <Input
                        id="start_date"
                        type="date"
                        value={residenceDates.start_date}
                        onChange={(e) => setResidenceDates(prev => ({ ...prev, start_date: e.target.value }))}
                        data-testid="residence-start-date"
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 mb-2">
                        <Checkbox
                          id="until_present"
                          checked={residenceDates.until_present}
                          onCheckedChange={(checked) => setResidenceDates(prev => ({ 
                            ...prev, 
                            until_present: checked,
                            end_date: checked ? "" : prev.end_date
                          }))}
                        />
                        <Label htmlFor="until_present" className="cursor-pointer text-sm">
                          עד היום (ועד בכלל)
                        </Label>
                      </div>
                      {!residenceDates.until_present && (
                        <Input
                          type="date"
                          value={residenceDates.end_date}
                          onChange={(e) => setResidenceDates(prev => ({ ...prev, end_date: e.target.value }))}
                          data-testid="residence-end-date"
                          dir="ltr"
                        />
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Verification Checkboxes */}
              <Card>
                <CardContent className="p-4">
                  <h4 className="font-semibold mb-3 flex items-center justify-between">
                    <span>אמצעי אימות</span>
                    {loadingSettings && (
                      <span className="text-xs text-slate-500">טוען הגדרות קודמות...</span>
                    )}
                  </h4>
                  <div className="space-y-3">
                    {verificationOptions.map((option) => (
                      <div key={option.key} className="flex items-center gap-2">
                        <Checkbox
                          id={option.key}
                          data-testid={`checkbox-${option.key}`}
                          checked={verifications[option.key]}
                          onCheckedChange={(checked) => 
                            setVerifications(prev => ({ ...prev, [option.key]: checked }))
                          }
                        />
                        <Label htmlFor={option.key} className="cursor-pointer">
                          {option.label}
                        </Label>
                      </div>
                    ))}
                    
                    {verifications.other_verified && (
                      <Textarea
                        placeholder="פרט אמצעי אימות אחר..."
                        value={verifications.other_details}
                        onChange={(e) => 
                          setVerifications(prev => ({ ...prev, other_details: e.target.value }))
                        }
                        data-testid="other-details-input"
                        className="mt-2"
                      />
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Rejection Reason */}
              <div className="space-y-2">
                <Label>סיבת דחייה (אם רלוונטי)</Label>
                <Textarea
                  placeholder="הזינו סיבה לדחייה..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  data-testid="rejection-reason-input"
                />
              </div>

              {/* Info about email notification */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                <p>📧 בעת אישור הבקשה, התושב יקבל התראה למייל עם העתק מהאישור (אם יש כתובת מייל)</p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() => { setSelectedRequest(null); resetForm(); }}
                >
                  ביטול
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleProcess("rejected")}
                  disabled={processing}
                  data-testid="reject-request-btn"
                >
                  <XCircle className="h-4 w-4 ml-2" />
                  דחייה
                </Button>
                <Button
                  onClick={() => handleProcess("approved")}
                  disabled={processing}
                  data-testid="approve-request-btn"
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  <CheckCircle className="h-4 w-4 ml-2" />
                  אישור והנפקה
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ClerkDashboard;
