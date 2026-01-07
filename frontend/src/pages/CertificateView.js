import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { ArrowRight, Download, Printer, FileText } from "lucide-react";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CertificateView = () => {
  const { id } = useParams();
  const { getAuthHeaders, user, token } = useAuth();
  const navigate = useNavigate();
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);
  const printFrameRef = useRef(null);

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

  const handlePrintPDF = async () => {
    try {
      // Get HTML from server
      const response = await axios.get(`${API}/certificate/${id}/pdf`, {
        headers: getAuthHeaders()
      });
      
      // Open in new window for printing
      const printWindow = window.open('', '_blank');
      printWindow.document.write(response.data.html);
      printWindow.document.close();
      
      // Wait for fonts to load then print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
        }, 500);
      };
      
      toast.success("האישור נפתח להדפסה");
    } catch (error) {
      toast.error("שגיאה בהכנת האישור להדפסה");
    }
  };

  const handleOpenHTML = async () => {
    // Open printable HTML version in new tab
    window.open(`${API}/certificate/${id}/html?token=${token}`, '_blank');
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

  const CheckBox = ({ checked, label }) => (
    <div className={`flex items-center gap-2 p-2 rounded text-sm ${checked ? 'bg-emerald-50' : ''}`}>
      <span className="text-lg font-bold">{checked ? '☑' : '☐'}</span>
      <span>{label}</span>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-700"></div>
      </div>
    );
  }

  if (!certificate || certificate.status !== "approved") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <FileText className="h-16 w-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 mb-4">האישור לא נמצא או טרם אושר</p>
          <Button onClick={goBack}>חזרה</Button>
        </div>
      </div>
    );
  }

  const processedDate = certificate.processed_at ? certificate.processed_at.slice(0, 10) : '';

  return (
    <div className="min-h-screen bg-slate-200 py-8 px-4 print:bg-white print:py-0">
      <div className="container mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Actions Bar - Hide on print */}
          <div className="flex items-center justify-between mb-6 print:hidden">
            <Button variant="ghost" onClick={goBack} data-testid="back-btn">
              <ArrowRight className="ml-2 h-4 w-4" />
              חזרה
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handlePrint} data-testid="print-btn">
                <Printer className="ml-2 h-4 w-4" />
                הדפסה
              </Button>
              <Button onClick={handlePrintPDF} data-testid="download-pdf-btn">
                <Download className="ml-2 h-4 w-4" />
                הדפסת PDF (A4)
              </Button>
            </div>
          </div>

          {/* Certificate - A4 Style */}
          <div 
            className="bg-white shadow-xl mx-auto print:shadow-none"
            style={{ 
              width: '210mm', 
              minHeight: '297mm', 
              padding: '15mm',
              fontFamily: "'Assistant', 'Heebo', Arial, sans-serif"
            }}
          >
            {/* Header */}
            <div className="text-center border-b-4 border-double border-teal-700 pb-4 mb-4">
              <h1 className="text-3xl font-bold text-teal-700 mb-1">מועצה מקומית כפר ע'ג'ר</h1>
              <p className="text-slate-500">רמת הגולן</p>
            </div>

            {/* Title Section */}
            <div className="text-center my-6 p-4 bg-teal-50 border border-teal-700 rounded-lg">
              <h2 className="text-2xl font-bold text-teal-700 mb-2">אישור תושבות</h2>
              <p className="text-xs text-slate-600">
                מכוח סעיפים 11, 11א, ו-11ב לפקודת מס הכנסה<br />
                וסעיף 11 לחוק אזור סחר חופשי באילת (התשמ"ה - 1985)
              </p>
            </div>

            {/* Certificate Number */}
            <div className="text-left mb-4">
              <div className="inline-block bg-amber-100 border border-amber-400 rounded px-4 py-2">
                <span className="text-sm text-amber-700">מספר אישור תושב: </span>
                <strong className="text-xl text-amber-800">{certificate.certificate_number}</strong>
              </div>
            </div>

            {/* Confirmation Text */}
            <p className="text-center text-lg mb-4">הריני לאשר בזאת כי:</p>

            {/* Personal Details */}
            <div className="border border-slate-200 rounded-lg p-4 mb-4">
              <h3 className="font-semibold text-teal-700 border-b border-slate-200 pb-2 mb-3 text-sm">
                פרטי התושב/ת
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-slate-500 text-xs">שם מלא (מר/גב')</span>
                  <p className="font-semibold">{certificate.resident_name}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-xs">מספר תעודת זהות</span>
                  <p className="font-semibold" dir="ltr" style={{ textAlign: 'right' }}>
                    {certificate.resident_id_number}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 text-xs">כתובת מגורים עיקרית</span>
                  <p className="font-semibold">{certificate.resident_address || "כפר ע'ג'ר"}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-xs">שנת לידה</span>
                  <p className="font-semibold">{certificate.resident_birth_year}</p>
                </div>
              </div>
            </div>

            {/* Residence Period */}
            <div className="text-center p-4 bg-teal-50 border border-teal-700 rounded-lg mb-4">
              <p>
                הנו/הנה תושב/ת <strong className="text-teal-700 text-lg">כפר ע'ג'ר</strong>
              </p>
              <p className="mt-2">
                מתאריך <strong>{certificate.residence_start_date}</strong>
                {' '}עד{' '}
                <strong>{certificate.residence_end_date || "ועד בכלל"}</strong>
              </p>
            </div>

            {/* Verification Methods */}
            <div className="border border-slate-200 rounded-lg p-4 mb-4">
              <h3 className="font-semibold text-teal-700 border-b border-slate-200 pb-2 mb-3 text-sm">
                האישור ניתן על בסיס הבדיקות הבאות:
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <CheckBox checked={certificate.arnona_verified} label="כרטסת המסים (ארנונה) של הרשות" />
                <CheckBox checked={certificate.id_card_verified} label="הרישום בתעודת הזהות" />
                <CheckBox checked={certificate.children_education_verified} label="ילדי המבקש/ת לומדים במוסד חינוכי ביישוב" />
                <CheckBox checked={certificate.rent_contract_verified} label="חוזה שכירות דירה/בית" />
                <CheckBox checked={certificate.water_bill_verified} label="חשבון מים" />
                <CheckBox checked={certificate.electricity_bill_verified} label="חשבון חשמל" />
                <div className="col-span-2">
                  <CheckBox 
                    checked={certificate.other_verified} 
                    label={`אחר: ${certificate.other_details || '_______________'}`} 
                  />
                </div>
              </div>
            </div>

            {/* Declaration */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-6 text-xs">
              <h4 className="font-bold text-slate-700 mb-2">הצהרת המבקש/ת:</h4>
              <p className="leading-relaxed mb-2">
                אני מצהיר/ה בזאת כי מקום מגוריי הקבוע הוא בכפר ע'ג'ר, כי בני משפחתי המתגוררים עמי גרים אף הם
                ביישוב זה, וכי מרבית קשריי המשפחתיים, הכלכליים והחברתיים הם ביישוב זה.
              </p>
              <p className="leading-relaxed mb-4">
                ידוע לי כי ניהול מרכז חיים כפול ו/או קבלת הטבות מס שלא כדין הינם עבירה על החוק
                והסמכות לקבוע אם אני זכאי/ת להטבות מס נתונה לרשות המסים בישראל.
              </p>
              <div className="flex justify-between text-sm">
                <div>
                  <span className="text-slate-500">שם: </span>
                  <strong>{certificate.resident_name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">מספר זהות: </span>
                  <strong>{certificate.resident_id_number}</strong>
                </div>
                <div>
                  <span className="text-slate-500">תאריך: </span>
                  <strong>{processedDate}</strong>
                </div>
              </div>
            </div>

            {/* Signatures */}
            <div className="grid grid-cols-3 gap-6 border-t border-slate-200 pt-6">
              <div className="text-center">
                <p className="text-xs text-slate-500 mb-1">תאריך</p>
                <p className="font-semibold text-sm">{processedDate}</p>
              </div>
              <div className="text-center">
                <div className="w-20 h-20 border-2 border-teal-700 rounded-full mx-auto flex items-center justify-center">
                  <div className="text-center text-teal-700">
                    <p className="text-[8px] leading-tight">מועצה מקומית</p>
                    <p className="text-[8px] leading-tight">כפר ע'ג'ר</p>
                    <p className="text-[7px] leading-tight mt-1">חותמת</p>
                  </div>
                </div>
              </div>
              <div className="text-center">
                <p className="text-xs text-slate-500 mb-1">שם עובד/ת הרשות המקומית</p>
                <p className="font-semibold text-sm">{certificate.processed_by_name}</p>
                <div className="border-t border-slate-400 w-24 mx-auto mt-8 pt-1">
                  <p className="text-xs text-slate-400">חתימה</p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center mt-8 pt-4 border-t border-slate-200 text-xs text-slate-500">
              <p>מועצה מקומית כפר ע'ג'ר | רמת הגולן</p>
              <p className="mt-1">* המקור יימסר לאזרח, העתק יישמר ע"י הרשות המקומית, בצירוף הבקשה והמסמכים שהוצגו ע"י הפונה</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 0;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default CertificateView;
