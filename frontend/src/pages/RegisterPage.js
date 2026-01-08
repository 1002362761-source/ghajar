import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Checkbox } from "../components/ui/checkbox";
import { toast } from "sonner";
import { Building2, ArrowRight, Calendar } from "lucide-react";
import { motion } from "framer-motion";

const RegisterPage = () => {
  const [formData, setFormData] = useState({
    id_number: "",
    full_name: "",
    phone: "",
    email: "",
    birth_year: "",
    address: "",
    residence_start_date: "",
    residence_end_date: "",
    password: "",
    confirm_password: ""
  });
  const [untilPresent, setUntilPresent] = useState(true);
  const [loading, setLoading] = useState(false);
  
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirm_password) {
      toast.error("הסיסמאות אינן תואמות");
      return;
    }
    
    if (formData.password.length < 6) {
      toast.error("הסיסמה חייבת להכיל לפחות 6 תווים");
      return;
    }
    
    setLoading(true);
    
    try {
      const submitData = {
        ...formData,
        birth_year: parseInt(formData.birth_year),
        residence_end_date: untilPresent ? null : formData.residence_end_date
      };
      delete submitData.confirm_password;
      
      const result = await register(submitData);
      toast.success("נרשמת בהצלחה!", { duration: 5000 });
      toast.info("הרישום שלך ממתין לאישור מהמועצה. תקבל הודעה כאשר הרישום יאושר.", { duration: 8000 });
      navigate("/login");
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בהרשמה";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Side - Image */}
      <div className="hidden lg:flex lg:w-1/2 relative">
        <div className="absolute inset-0 bg-gradient-to-br from-teal-700/95 to-teal-900/98 z-10"></div>
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('https://images.pexels.com/photos/4881619/pexels-photo-4881619.jpeg')" }}
        ></div>
        <div className="relative z-20 flex flex-col justify-center p-12 text-white">
          <div className="flex items-center gap-3 mb-8">
            <Building2 className="h-10 w-10 text-amber-400" />
            <h1 className="text-3xl font-heebo font-bold">מועצה מקומית ע'ג'ר</h1>
          </div>
          <h2 className="text-4xl font-heebo font-bold mb-4">
            הצטרפו למערכת
          </h2>
          <p className="text-teal-100 text-lg max-w-md">
            הירשמו למערכת כדי להנפיק אישורי תושבות בקלות ובמהירות
          </p>
        </div>
      </div>
      
      {/* Right Side - Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-slate-50 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-lg py-8"
        >
          <Link 
            to="/" 
            className="inline-flex items-center text-teal-700 hover:text-teal-800 mb-6 font-medium"
          >
            <ArrowRight className="ml-1 h-4 w-4" />
            חזרה לדף הבית
          </Link>
          
          <Card className="border-0 shadow-xl">
            <CardHeader className="space-y-1 pb-4">
              <div className="lg:hidden flex items-center gap-2 mb-4">
                <Building2 className="h-8 w-8 text-teal-700" />
                <span className="text-xl font-heebo font-bold text-slate-900">מועצה מקומית ע'ג'ר</span>
              </div>
              <CardTitle className="text-2xl font-heebo">הרשמה למערכת</CardTitle>
              <CardDescription>
                מלאו את הפרטים הבאים להרשמה
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="id_number">תעודת זהות *</Label>
                    <Input
                      id="id_number"
                      data-testid="register-id-input"
                      name="id_number"
                      type="text"
                      placeholder="123456789"
                      value={formData.id_number}
                      onChange={handleChange}
                      required
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="full_name">שם מלא *</Label>
                    <Input
                      id="full_name"
                      data-testid="register-name-input"
                      name="full_name"
                      type="text"
                      placeholder="ישראל ישראלי"
                      value={formData.full_name}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">טלפון *</Label>
                    <Input
                      id="phone"
                      data-testid="register-phone-input"
                      name="phone"
                      type="tel"
                      placeholder="050-1234567"
                      value={formData.phone}
                      onChange={handleChange}
                      required
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">אימייל</Label>
                    <Input
                      id="email"
                      data-testid="register-email-input"
                      name="email"
                      type="email"
                      placeholder="email@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      dir="ltr"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="birth_year">שנת לידה *</Label>
                    <Input
                      id="birth_year"
                      data-testid="register-birth-year-input"
                      name="birth_year"
                      type="number"
                      placeholder="1990"
                      min="1900"
                      max={new Date().getFullYear()}
                      value={formData.birth_year}
                      onChange={handleChange}
                      required
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">כתובת *</Label>
                    <Input
                      id="address"
                      data-testid="register-address-input"
                      name="address"
                      type="text"
                      placeholder="רחוב ומספר בית"
                      value={formData.address}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label>תאריך תחילת מגורים ביישוב *</Label>
                  <Input
                    id="residence_start_date"
                    data-testid="register-residence-start-input"
                    name="residence_start_date"
                    type="date"
                    value={formData.residence_start_date}
                    onChange={handleChange}
                    required
                    dir="ltr"
                  />
                </div>
                
                <div className="space-y-2">
                  <div className="flex items-center gap-2 mb-2">
                    <Checkbox
                      id="untilPresent"
                      data-testid="register-until-present-checkbox"
                      checked={untilPresent}
                      onCheckedChange={setUntilPresent}
                    />
                    <Label htmlFor="untilPresent" className="cursor-pointer">
                      מתגורר ביישוב עד היום
                    </Label>
                  </div>
                  {!untilPresent && (
                    <Input
                      id="residence_end_date"
                      data-testid="register-residence-end-input"
                      name="residence_end_date"
                      type="date"
                      value={formData.residence_end_date}
                      onChange={handleChange}
                      required={!untilPresent}
                      dir="ltr"
                    />
                  )}
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="password">סיסמה *</Label>
                    <Input
                      id="password"
                      data-testid="register-password-input"
                      name="password"
                      type="password"
                      placeholder="לפחות 6 תווים"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      minLength={6}
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm_password">אישור סיסמה *</Label>
                    <Input
                      id="confirm_password"
                      data-testid="register-confirm-password-input"
                      name="confirm_password"
                      type="password"
                      placeholder="הזינו שוב"
                      value={formData.confirm_password}
                      onChange={handleChange}
                      required
                      dir="ltr"
                    />
                  </div>
                </div>
                
                <Button 
                  type="submit" 
                  data-testid="register-submit-btn"
                  className="w-full h-12 bg-teal-700 hover:bg-teal-800"
                  disabled={loading}
                >
                  {loading ? "נרשם..." : "הרשמה"}
                </Button>
              </form>
              
              <div className="mt-6 text-center">
                <p className="text-slate-600">
                  כבר רשומים?{" "}
                  <Link to="/login" className="text-teal-700 hover:text-teal-800 font-medium">
                    התחברו כאן
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default RegisterPage;
