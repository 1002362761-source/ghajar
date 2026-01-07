import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { ArrowRight, Download, Printer, FileText, CheckCircle } from "lucide-react";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CertificateView = () => {
  const { id } = useParams();
  const { getAuthHeaders, user } = useAuth();
  const navigate = useNavigate();
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);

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
      // Get HTML from server with authentication
      const response = await axios.get(`${API}/certificate/${id}/pdf`, {
        headers: getAuthHeaders()
      });
      
      // Open in new window for printing
      const printWindow = window.open('', '_blank', 'width=800,height=1000');
      printWindow.document.write(response.data.html);
      printWindow.document.close();
      
      // Wait for fonts and images to load then print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
        }, 1000);
      };
      
      toast.success("האישור נפתח להדפסה");
    } catch (error) {
      console.error("PDF Error:", error);
      toast.error("שגיאה בהכנת האישור להדפסה");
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
                הדפסה ישירה
              </Button>
              <Button onClick={handlePrintPDF} data-testid="download-pdf-btn">
                <Download className="ml-2 h-4 w-4" />
                הדפסת PDF (A4)
              </Button>
            </div>
          </div>

          {/* Certificate - A4 Style - Compact for one page */}
          <div 
            className="bg-white shadow-xl mx-auto print:shadow-none"
            style={{ 
              width: '210mm', 
              minHeight: '297mm', 
              maxHeight: '297mm',
              padding: '10mm',
              fontFamily: "'Assistant', 'Heebo', Arial, sans-serif",
              fontSize: '9pt',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div className="text-center border-b-2 border-double border-teal-700 pb-2 mb-2">
              <h1 className="text-2xl font-bold text-teal-700 mb-0">מועצה מקומית כפר ע'ג'ר</h1>
              <p className="text-slate-500 text-sm">רמת הגולן</p>
            </div>

            {/* Title Section */}
            <div className="text-center my-3 p-2 bg-teal-50 border border-teal-700 rounded">
              <h2 className="text-xl font-bold text-teal-700 mb-1">אישור תושבות</h2>
              <p className="text-[8pt] text-slate-600">
                מכוח סעיפים 11, 11א, ו-11ב לפקודת מס הכנסה וסעיף 11 לחוק אזור סחר חופשי באילת (התשמ"ה - 1985)
              </p>
            </div>

            {/* Certificate Number */}
            <div className="text-left mb-2">
              <div className="inline-block bg-amber-100 border border-amber-400 rounded px-3 py-1">
                <span className="text-xs text-amber-700">מספר אישור תושב: </span>
                <strong className="text-base text-amber-800">{certificate.certificate_number}</strong>
              </div>
            </div>

            {/* Confirmation Text */}
            <p className="text-center text-sm mb-2">הריני לאשר בזאת כי:</p>

            {/* Personal Details */}
            <div className="border border-slate-200 rounded p-2 mb-2">
              <h3 className="font-semibold text-teal-700 border-b border-slate-200 pb-1 mb-2 text-[9pt]">
                פרטי התושב/ת
              </h3>
              <div className="grid grid-cols-2 gap-2 text-[9pt]">
                <div>
                  <span className="text-slate-500 text-[7pt]">שם מלא (מר/גב')</span>
                  <p className="font-semibold">{certificate.resident_name}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[7pt]">מספר תעודת זהות</span>
                  <p className="font-semibold" dir="ltr" style={{ textAlign: 'right' }}>
                    {certificate.resident_id_number}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 text-[7pt]">כתובת מגורים עיקרית</span>
                  <p className="font-semibold">{certificate.resident_address || "כפר ע'ג'ר"}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[7pt]">שנת לידה</span>
                  <p className="font-semibold">{certificate.resident_birth_year}</p>
                </div>
              </div>
            </div>

            {/* Residence Period */}
            <div className="text-center p-2 bg-teal-50 border border-teal-700 rounded mb-2">
              <p className="text-sm">
                הנו/הנה תושב/ת <strong className="text-teal-700">כפר ע'ג'ר</strong>
              </p>
              <p className="text-sm">
                מתאריך <strong>{certificate.residence_start_date}</strong>
                {' '}עד{' '}
                <strong>{certificate.residence_end_date || "ועד בכלל"}</strong>
              </p>
            </div>

            {/* Verification Methods */}
            <div className="border border-slate-200 rounded p-2 mb-2">
              <h3 className="font-semibold text-teal-700 border-b border-slate-200 pb-1 mb-2 text-[9pt]">
                האישור ניתן על בסיס הבדיקות הבאות:
              </h3>
              <div className="grid grid-cols-2 gap-1 text-[8pt]">
                <div className={`flex items-center gap-1 p-1 rounded ${certificate.arnona_verified ? 'bg-emerald-50' : ''}`}>
                  <span className="font-bold">{certificate.arnona_verified ? '☑' : '☐'}</span>
                  <span>כרטסת המסים (ארנונה) של הרשות</span>
                </div>
                <div className={`flex items-center gap-1 p-1 rounded ${certificate.id_card_verified ? 'bg-emerald-50' : ''}`}>
                  <span className="font-bold">{certificate.id_card_verified ? '☑' : '☐'}</span>
                  <span>הרישום בתעודת הזהות</span>
                </div>
                <div className={`flex items-center gap-1 p-1 rounded ${certificate.children_education_verified ? 'bg-emerald-50' : ''}`}>
                  <span className="font-bold">{certificate.children_education_verified ? '☑' : '☐'}</span>
                  <span>ילדי המבקש/ת לומדים במוסד חינוכי ביישוב</span>
                </div>
                <div className={`flex items-center gap-1 p-1 rounded ${certificate.rent_contract_verified ? 'bg-emerald-50' : ''}`}>
                  <span className="font-bold">{certificate.rent_contract_verified ? '☑' : '☐'}</span>
                  <span>חוזה שכירות דירה/בית</span>
                </div>
                <div className={`flex items-center gap-1 p-1 rounded ${certificate.water_bill_verified ? 'bg-emerald-50' : ''}`}>
                  <span className="font-bold">{certificate.water_bill_verified ? '☑' : '☐'}</span>
                  <span>חשבון מים</span>
                </div>
                <div className={`flex items-center gap-1 p-1 rounded ${certificate.electricity_bill_verified ? 'bg-emerald-50' : ''}`}>
                  <span className="font-bold">{certificate.electricity_bill_verified ? '☑' : '☐'}</span>
                  <span>חשבון חשמל</span>
                </div>
                <div className={`flex items-center gap-1 p-1 rounded col-span-2 ${certificate.other_verified ? 'bg-emerald-50' : ''}`}>
                  <span className="font-bold">{certificate.other_verified ? '☑' : '☐'}</span>
                  <span>אחר: {certificate.other_details || '_______________'}</span>
                </div>
              </div>
            </div>

            {/* Declaration */}
            <div className="bg-slate-50 border border-slate-200 rounded p-2 mb-2 text-[7pt]">
              <h4 className="font-bold text-slate-700 mb-1 text-[8pt]">הצהרת המבקש/ת:</h4>
              <p className="leading-tight mb-1">
                אני מצהיר/ה בזאת כי מקום מגוריי הקבוע הוא בכפר ע'ג'ר, כי בני משפחתי המתגוררים עמי גרים אף הם
                ביישוב זה, וכי מרבית קשריי המשפחתיים, הכלכליים והחברתיים הם ביישוב זה.
                ידוע לי כי ניהול מרכז חיים כפול ו/או קבלת הטבות מס שלא כדין הינם עבירה על החוק
                והסמכות לקבוע אם אני זכאי/ת להטבות מס נתונה לרשות המסים בישראל.
              </p>
              <div className="flex justify-between text-[8pt] mt-2">
                <div><span className="text-slate-500">שם: </span><strong>{certificate.resident_name}</strong></div>
                <div><span className="text-slate-500">מספר זהות: </span><strong>{certificate.resident_id_number}</strong></div>
                <div><span className="text-slate-500">תאריך: </span><strong>{processedDate}</strong></div>
              </div>
            </div>

            {/* Signatures */}
            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-3">
              <div className="text-center">
                <p className="text-[7pt] text-slate-500 mb-1">תאריך</p>
                <p className="font-semibold text-[9pt]">{processedDate}</p>
              </div>
              <div className="text-center">
                <p className="text-[7pt] text-slate-500 mb-1">חותמת הרשות</p>
                <div className="w-14 h-14 border-2 border-teal-700 rounded-full mx-auto flex items-center justify-center">
                  <div className="text-center text-teal-700">
                    <p className="text-[6pt] leading-tight">מועצה מקומית</p>
                    <p className="text-[6pt] leading-tight">כפר ע'ג'ר</p>
                    <p className="text-[5pt] leading-tight mt-0.5">חותמת</p>
                  </div>
                </div>
              </div>
              <div className="text-center">
                <p className="text-[7pt] text-slate-500 mb-1">שם עובד/ת הרשות המקומית</p>
                <p className="font-semibold text-[9pt]">{certificate.processed_by_name}</p>
                <div className="border-t border-slate-400 w-16 mx-auto mt-6 pt-0.5">
                  <p className="text-[6pt] text-slate-400">חתימה</p>
                </div>
              </div>
            </div>

            {/* Digital Signature Notice */}
            <div className="bg-blue-50 border border-blue-200 rounded p-2 mt-2 text-center">
              <p className="text-[7pt] text-blue-700 flex items-center justify-center gap-1">
                <CheckCircle className="h-3 w-3" />
                מסמך זה נחתם באופן דיגיטלי על ידי {certificate.processed_by_name} בתאריך {processedDate}
              </p>
            </div>

            {/* Footer */}
            <div className="text-center mt-2 pt-2 border-t border-slate-200 text-[6pt] text-slate-500">
              <p>מועצה מקומית כפר ע'ג'ר | רמת הגולן</p>
              <p>* המקור יימסר לאזרח, העתק יישמר ע"י הרשות המקומית, בצירוף הבקשה והמסמכים שהוצגו ע"י הפונה</p>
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
