import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { toast } from "sonner";
import { Building2, Eye, EyeOff, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const isEmployee = searchParams.get("type") === "employee";
  
  const [idNumber, setIdNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const user = await login(idNumber, password);
      toast.success(`ברוך הבא, ${user.full_name}!`);
      
      // Redirect based on role
      if (user.role === "admin") {
        navigate("/admin");
      } else if (user.role === "clerk") {
        navigate("/clerk");
      } else {
        navigate("/dashboard");
      }
    } catch (error) {
      const message = error.response?.data?.detail || "שגיאה בהתחברות";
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
          style={{ backgroundImage: "url('https://images.pexels.com/photos/35501453/pexels-photo-35501453.jpeg')" }}
        ></div>
        <div className="relative z-20 flex flex-col justify-center p-12 text-white">
          <div className="flex items-center gap-3 mb-8">
            <Building2 className="h-10 w-10 text-amber-400" />
            <h1 className="text-3xl font-heebo font-bold">מועצה מקומית ע'ג'ר</h1>
          </div>
          <h2 className="text-4xl font-heebo font-bold mb-4">
            מערכת אישורי תושבות
          </h2>
          <p className="text-teal-100 text-lg max-w-md">
            מערכת דיגיטלית להנפקת אישורי תושבות לתושבי היישוב
          </p>
        </div>
      </div>
      
      {/* Right Side - Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-slate-50">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md"
        >
          <Link 
            to="/" 
            className="inline-flex items-center text-teal-700 hover:text-teal-800 mb-8 font-medium"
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
              <CardTitle className="text-2xl font-heebo">
                {isEmployee ? "כניסת עובדים" : "כניסה למערכת"}
              </CardTitle>
              <CardDescription>
                {isEmployee 
                  ? "היכנסו עם פרטי העובד שלכם" 
                  : "היכנסו עם תעודת הזהות והסיסמה שלכם"
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="idNumber">תעודת זהות</Label>
                  <Input
                    id="idNumber"
                    data-testid="login-id-input"
                    type="text"
                    placeholder="הזינו תעודת זהות"
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    required
                    className="h-12"
                    dir="ltr"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="password">סיסמה</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      data-testid="login-password-input"
                      type={showPassword ? "text" : "password"}
                      placeholder="הזינו סיסמה"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="h-12 pl-10"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
                
                <Button 
                  type="submit" 
                  data-testid="login-submit-btn"
                  className="w-full h-12 bg-teal-700 hover:bg-teal-800"
                  disabled={loading}
                >
                  {loading ? "מתחבר..." : "התחברות"}
                </Button>
              </form>
              
              {!isEmployee && (
                <div className="mt-6 text-center">
                  <p className="text-slate-600">
                    עדיין לא רשומים?{" "}
                    <Link to="/register" className="text-teal-700 hover:text-teal-800 font-medium">
                      הירשמו כאן
                    </Link>
                  </p>
                </div>
              )}
              
              <div className="mt-4 text-center">
                <Link 
                  to={isEmployee ? "/login" : "/login?type=employee"} 
                  className="text-sm text-slate-500 hover:text-slate-700"
                >
                  {isEmployee ? "כניסה לתושבים" : "כניסה לעובדים"}
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;
