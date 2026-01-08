import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { toast } from "sonner";
import { ArrowRight, Download, Printer, FileText, X, ZoomIn, ZoomOut } from "lucide-react";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CertificateView = () => {
  const { id } = useParams();
  const { getAuthHeaders, user } = useAuth();
  const navigate = useNavigate();
  const [certificate, setCertificate] = useState(null);
  const [certificateHtml, setCertificateHtml] = useState(null);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(100);
  const iframeRef = useRef(null);

  useEffect(() => {
    fetchCertificate();
  }, [id]);

  const fetchCertificate = async () => {
    try {
      // Fetch certificate data
      const response = await axios.get(`${API}/certificate/${id}`, {
        headers: getAuthHeaders()
      });
      setCertificate(response.data);
      
      // Fetch certificate HTML
      const htmlResponse = await axios.get(`${API}/certificate/${id}/html`, {
        headers: getAuthHeaders()
      });
      setCertificateHtml(htmlResponse.data.html);
    } catch (error) {
      toast.error("שגיאה בטעינת האישור");
    } finally {
      setLoading(false);
    }
  };

  const handlePrintPDF = () => {
    if (!certificateHtml) {
      toast.error("האישור עדיין לא נטען");
      return;
    }
    
    // Open in new window for printing
    const printWindow = window.open('', '_blank', 'width=900,height=1100');
    printWindow.document.write(certificateHtml);
    printWindow.document.close();
    
    // Wait for content to load then print
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
      }, 500);
    };
    
    toast.success("האישור נפתח להדפסה");
  };

  const handleDownloadPDF = async () => {
    if (!certificateHtml) {
      toast.error("האישור עדיין לא נטען");
      return;
    }
    
    // Create download with HTML
    const blob = new Blob([certificateHtml], { type: 'text/html' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `certificate_${certificate?.certificate_number?.replace('/', '_') || id}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    
    toast.success("האישור הורד בהצלחה - פתח את הקובץ והדפס כ-PDF");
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

  return (
    <div className="min-h-screen bg-slate-800 flex flex-col">
      {/* Top Action Bar */}
      <div className="bg-slate-900 text-white p-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={goBack} className="text-white hover:bg-slate-700">
            <ArrowRight className="ml-2 h-4 w-4" />
            חזרה
          </Button>
          <span className="text-sm text-slate-400">|</span>
          <span className="font-medium">אישור מספר {certificate.certificate_number}</span>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Zoom Controls */}
          <div className="flex items-center gap-1 bg-slate-700 rounded px-2 py-1 ml-4">
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-7 w-7 p-0 text-white hover:bg-slate-600"
              onClick={() => setZoom(Math.max(50, zoom - 10))}
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm w-12 text-center">{zoom}%</span>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-7 w-7 p-0 text-white hover:bg-slate-600"
              onClick={() => setZoom(Math.min(150, zoom + 10))}
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
          
          <Button 
            variant="outline" 
            onClick={handleDownloadPDF}
            className="border-slate-600 text-white hover:bg-slate-700"
          >
            <Download className="ml-2 h-4 w-4" />
            הורדה
          </Button>
          <Button 
            onClick={handlePrintPDF}
            className="bg-teal-600 hover:bg-teal-700"
          >
            <Printer className="ml-2 h-4 w-4" />
            הדפסה
          </Button>
        </div>
      </div>

      {/* Certificate Preview Area */}
      <div className="flex-1 overflow-auto p-6 flex justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="relative"
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center'
          }}
        >
          {certificateHtml ? (
            <div 
              className="bg-white shadow-2xl"
              style={{ 
                width: '210mm', 
                minHeight: '297mm',
              }}
            >
              <iframe
                ref={iframeRef}
                srcDoc={certificateHtml}
                title="Certificate Preview"
                className="w-full h-full border-0"
                style={{ 
                  width: '210mm', 
                  height: '297mm',
                  pointerEvents: 'none'
                }}
              />
            </div>
          ) : (
            <div className="bg-white shadow-2xl flex items-center justify-center" style={{ width: '210mm', height: '297mm' }}>
              <div className="text-center text-slate-400">
                <FileText className="h-16 w-16 mx-auto mb-4" />
                <p>טוען אישור...</p>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Certificate Info Footer */}
      <div className="bg-slate-900 text-white p-3 flex items-center justify-center gap-6 text-sm">
        <span>
          <strong>תושב:</strong> {certificate.resident_name}
        </span>
        <span className="text-slate-500">|</span>
        <span>
          <strong>ת.ז:</strong> {certificate.resident_id_number}
        </span>
        <span className="text-slate-500">|</span>
        <span>
          <strong>תאריך הנפקה:</strong> {certificate.processed_at?.slice(0, 10)}
        </span>
        <span className="text-slate-500">|</span>
        <span>
          <strong>אושר ע"י:</strong> {certificate.processed_by_name}
        </span>
      </div>
    </div>
  );
};

export default CertificateView;
