import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { 
  Building2, ArrowRight, Download, Printer, CheckCircle, 
  User, Calendar, MapPin, FileText
} from "lucide-react";
import { motion } from "framer-motion";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CertificateView = () => {
  const { id } = useParams();
  const { getAuthHeaders, user } = useAuth();
  const navigate = useNavigate();
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);
  const certificateRef = useRef(null);

  useEffect(() => {
    fetchCertificate();
  }, [id]);

  const fetchCertificate = async () => {
    try {
      const response = await axios.get(`${API}/certificate/${id}`, {
        headers: getAuthHeaders()
      });
      setCertificate(response.data);
    } catch (error) {
      toast.error("שגיאה בטעינת האישור");
      navigate(-1);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!certificateRef.current) return;
    
    try {
      const canvas = await html2canvas(certificateRef.current, {
        scale: 2,
        useCORS: true,
        logging: false
      });
      
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });
      
      const imgWidth = 210;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      pdf.addImage(imgData, "PNG", 0, 0, imgWidth, imgHeight);
      pdf.save(`certificate_${certificate.certificate_number?.replace("/", "_")}.pdf`);
      
      toast.success("האישור הורד בהצלחה");
    } catch (error) {
      toast.error("שגיאה בהורדת האישור");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const goBack = () => {
    if (user?.role === "admin") {
      navigate("/admin");
    } else if (user?.role === "clerk") {
      navigate("/clerk");
    } else {
      navigate("/dashboard");
    }
  };

  const verificationLabels = {
    arnona_verified: "כרטסת המסים (ארנונה) של הרשות",
    id_card_verified: "הרישום בתעודת הזהות",
    children_education_verified: "ילדי המבקש לומדים במוסד חינוכי ביישוב",
    rent_contract_verified: "חוזה שכירות דירה/בית",
    water_bill_verified: "חשבון מים",
    electricity_bill_verified: "חשבון חשמל",
    other_verified: "אחר"
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-700"></div>
      </div>
    );
  }

  if (!certificate || certificate.status !== "approved") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <FileText className="h-16 w-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500">האישור לא נמצא או טרם אושר</p>
          <Button onClick={goBack} className="mt-4">
            חזרה
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="container mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Actions Bar */}
          <div className="flex items-center justify-between mb-6 no-print">
            <Button variant="ghost" onClick={goBack} data-testid="back-btn">
              <ArrowRight className="ml-2 h-4 w-4" />
              חזרה
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handlePrint} data-testid="print-btn">
                <Printer className="ml-2 h-4 w-4" />
                הדפסה
              </Button>
              <Button onClick={handleDownloadPDF} data-testid="download-pdf-btn">
                <Download className="ml-2 h-4 w-4" />
                הורדת PDF
              </Button>
            </div>
          </div>

          {/* Certificate */}
          <Card className="certificate-preview overflow-hidden" ref={certificateRef}>
            <CardContent className="p-0">
              {/* Header */}
              <div className="bg-gradient-to-l from-teal-700 to-teal-800 text-white p-8 text-center">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <Building2 className="h-10 w-10 text-amber-400" />
                  <h1 className="text-3xl font-heebo font-bold">מועצה מקומית ע'ג'ר</h1>
                </div>
                <p className="text-teal-100">רמת הגולן</p>
                <div className="mt-6">
                  <h2 className="text-2xl font-heebo font-semibold">אישור תושבות</h2>
                  <p className="text-sm text-teal-200 mt-1">
                    מכוח סעיפים 11, 11א, ו-11ב לפקודת מס הכנסה
                  </p>
                </div>
              </div>

              {/* Certificate Number */}
              <div className="bg-amber-50 border-b border-amber-200 px-8 py-4 flex justify-between items-center">
                <div>
                  <span className="text-amber-700 font-medium">מספר אישור תושב:</span>
                  <span className="text-2xl font-bold text-amber-800 mr-3">
                    {certificate.certificate_number}
                  </span>
                </div>
                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                  <CheckCircle className="h-4 w-4 ml-1" />
                  מאושר
                </Badge>
              </div>

              {/* Content */}
              <div className="p-8 space-y-6">
                {/* Confirmation Text */}
                <div className="text-center py-4 border-b border-slate-200">
                  <p className="text-lg text-slate-700">
                    הריני לאשר בזאת כי
                  </p>
                </div>

                {/* Resident Details */}
                <div className="bg-slate-50 rounded-lg p-6">
                  <div className="grid grid-cols-2 gap-y-4 gap-x-8">
                    <div className="flex items-center gap-3">
                      <User className="h-5 w-5 text-teal-600" />
                      <div>
                        <p className="text-xs text-slate-500">שם מלא</p>
                        <p className="font-semibold text-slate-900">{certificate.resident_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-teal-600" />
                      <div>
                        <p className="text-xs text-slate-500">מספר תעודת זהות</p>
                        <p className="font-semibold text-slate-900" dir="ltr">{certificate.resident_id_number}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <MapPin className="h-5 w-5 text-teal-600" />
                      <div>
                        <p className="text-xs text-slate-500">כתובת מגורים</p>
                        <p className="font-semibold text-slate-900">{certificate.resident_address || "כפר ע'ג'ר"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Calendar className="h-5 w-5 text-teal-600" />
                      <div>
                        <p className="text-xs text-slate-500">שנת לידה</p>
                        <p className="font-semibold text-slate-900">{certificate.resident_birth_year}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Residence Period */}
                <div className="text-center py-4 bg-teal-50 rounded-lg">
                  <p className="text-slate-600">
                    הנו/הנה תושב/ת <span className="font-bold text-teal-700">כפר ע'ג'ר</span>
                  </p>
                  <p className="text-slate-600 mt-2">
                    מתאריך <span className="font-bold" dir="ltr">{certificate.residence_start_date}</span>
                    {" "}עד{" "}
                    <span className="font-bold">
                      {certificate.residence_end_date || "ועד בכלל"}
                    </span>
                  </p>
                </div>

                {/* Verification Methods */}
                <div>
                  <h4 className="font-semibold text-slate-700 mb-3">
                    האישור ניתן על בסיס הסעיפים הבאים:
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(verificationLabels).map(([key, label]) => (
                      <div 
                        key={key} 
                        className={`flex items-center gap-2 p-2 rounded ${
                          certificate[key] ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-50 text-slate-400'
                        }`}
                      >
                        <span className="text-lg">{certificate[key] ? '☑' : '☐'}</span>
                        <span className="text-sm">
                          {key === 'other_verified' && certificate.other_details 
                            ? `${label}: ${certificate.other_details}`
                            : label
                          }
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Signature Section */}
                <div className="border-t border-slate-200 pt-6 mt-6">
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="text-sm text-slate-500">תאריך הנפקה</p>
                      <p className="font-medium">
                        {new Date(certificate.processed_at).toLocaleDateString('he-IL')}
                      </p>
                    </div>
                    <div className="text-center">
                      <div className="w-24 h-24 border-2 border-teal-700 rounded-full flex items-center justify-center mx-auto mb-2">
                        <div className="text-center">
                          <Building2 className="h-8 w-8 text-teal-700 mx-auto" />
                          <p className="text-[8px] text-teal-700 mt-1">חותמת הרשות</p>
                        </div>
                      </div>
                    </div>
                    <div className="text-left">
                      <p className="text-sm text-slate-500">שם עובד/ת הרשות המקומית</p>
                      <p className="font-medium">{certificate.processed_by_name}</p>
                      <div className="mt-2 border-t border-slate-300 pt-2 w-32">
                        <p className="text-xs text-slate-400">חתימה</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="bg-slate-100 px-8 py-4 text-center text-xs text-slate-500 border-t">
                <p>מועצה מקומית כפר ע'ג'ר | רמת הגולן</p>
                <p>* המקור יימסר לאזרח, העתק יישמר ע"י הרשות המקומית</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default CertificateView;
