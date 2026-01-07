import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { FileText, Users, Shield, Clock, CheckCircle, Building2, Sparkles, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const LandingPage = () => {
  const [logo, setLogo] = useState(null);

  useEffect(() => {
    fetchLogo();
  }, []);

  const fetchLogo = async () => {
    try {
      const response = await axios.get(`${API}/public/council-logo`);
      if (response.data.logo) {
        setLogo(response.data.logo);
      }
    } catch (error) {
      // Logo not uploaded yet, use default
    }
  };

  const features = [
    {
      icon: FileText,
      title: "אישור תושבות דיגיטלי",
      description: "הנפקת אישורים מהירה ומאובטחת ישירות מהמערכת",
      color: "from-teal-500 to-emerald-500"
    },
    {
      icon: Clock,
      title: "זמין 24/7",
      description: "שלחו בקשות בכל עת, מכל מקום",
      color: "from-amber-500 to-orange-500"
    },
    {
      icon: Shield,
      title: "מאובטח ומוגן",
      description: "אבטחה ברמה הגבוהה ביותר לנתונים שלכם",
      color: "from-blue-500 to-indigo-500"
    },
    {
      icon: CheckCircle,
      title: "עדכונים בזמן אמת",
      description: "קבלו עדכונים על סטטוס הבקשה",
      color: "from-purple-500 to-pink-500"
    }
  ];

  // Floating animation variants
  const floatVariants = {
    animate: {
      y: [0, -10, 0],
      transition: {
        duration: 3,
        repeat: Infinity,
        ease: "easeInOut"
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 right-10 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-20 left-10 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-teal-600/5 rounded-full blur-3xl"></div>
        
        {/* Floating particles */}
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-teal-400/30 rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              y: [0, -30, 0],
              opacity: [0.3, 0.8, 0.3],
            }}
            transition={{
              duration: 3 + Math.random() * 2,
              repeat: Infinity,
              delay: Math.random() * 2,
            }}
          />
        ))}
      </div>

      {/* Hero Section */}
      <div className="relative z-10">
        <div className="container mx-auto px-6 py-16 md:py-24">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center"
          >
            {/* Logo and Title */}
            <motion.div 
              className="flex items-center justify-center gap-4 mb-8"
              variants={floatVariants}
              animate="animate"
            >
              {logo ? (
                <img 
                  src={logo} 
                  alt="לוגו המועצה" 
                  className="h-20 w-20 md:h-24 md:w-24 object-contain drop-shadow-2xl"
                />
              ) : (
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-2xl blur-lg opacity-50"></div>
                  <div className="relative bg-gradient-to-br from-teal-500 to-emerald-600 p-4 rounded-2xl">
                    <Building2 className="h-12 w-12 md:h-16 md:w-16 text-white" />
                  </div>
                </div>
              )}
            </motion.div>

            <motion.h1 
              className="text-4xl md:text-6xl lg:text-7xl font-heebo font-bold text-white mb-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.8 }}
            >
              <span className="bg-gradient-to-l from-teal-400 via-emerald-400 to-teal-400 bg-clip-text text-transparent">
                מועצה מקומית
              </span>
              <br />
              <span className="text-white">כפר ע'ג'ר</span>
            </motion.h1>
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.8 }}
            >
              <p className="text-xl md:text-2xl text-teal-300 mb-2 font-assistant">
                מערכת הנפקת אישורי תושבות
              </p>
              <p className="text-base md:text-lg text-slate-400 max-w-2xl mx-auto mb-10">
                מערכת דיגיטלית מתקדמת להנפקת אישורי תושבות לתושבי היישוב
              </p>
            </motion.div>
            
            <motion.div 
              className="flex flex-col sm:flex-row gap-4 justify-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.8 }}
            >
              <Link to="/login">
                <Button 
                  data-testid="resident-login-btn"
                  size="lg" 
                  className="group relative overflow-hidden bg-gradient-to-l from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white px-8 py-6 text-lg font-semibold shadow-lg shadow-teal-500/25 hover:shadow-xl hover:shadow-teal-500/30 transition-all duration-300"
                >
                  <span className="relative z-10 flex items-center">
                    <Users className="ml-2 h-5 w-5" />
                    כניסת תושבים
                    <ArrowLeft className="mr-2 h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                  </span>
                </Button>
              </Link>
              <Link to="/login?type=employee">
                <Button 
                  data-testid="employee-login-btn"
                  size="lg" 
                  variant="outline"
                  className="border-2 border-teal-500/50 text-teal-300 hover:bg-teal-500/10 hover:border-teal-400 px-8 py-6 text-lg font-semibold backdrop-blur-sm transition-all duration-300"
                >
                  <Shield className="ml-2 h-5 w-5" />
                  כניסת עובדים
                </Button>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Features Section */}
      <section className="relative z-10 py-20 px-6">
        <div className="container mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-sm mb-4">
              <Sparkles className="h-4 w-4" />
              יתרונות המערכת
            </div>
            <h2 className="text-3xl md:text-4xl font-heebo font-bold text-white mb-4">
              למה לבחור במערכת שלנו?
            </h2>
            <p className="text-lg text-slate-400 max-w-2xl mx-auto">
              מערכת מתקדמת ונוחה להנפקת אישורי תושבות
            </p>
          </motion.div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                whileHover={{ y: -5, transition: { duration: 0.2 } }}
              >
                <Card className="h-full bg-slate-800/50 backdrop-blur-sm border-slate-700/50 hover:border-teal-500/30 transition-all duration-300 group">
                  <CardContent className="p-6 text-center">
                    <div className={`w-14 h-14 bg-gradient-to-br ${feature.color} rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                      <feature.icon className="h-7 w-7 text-white" />
                    </div>
                    <h3 className="text-lg font-heebo font-semibold text-white mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-slate-400 font-assistant text-sm">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Process Section */}
      <section className="relative z-10 py-20 px-6">
        <div className="container mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-heebo font-bold text-white mb-4">
              איך זה עובד?
            </h2>
          </motion.div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: "1", title: "הרשמה למערכת", desc: "הירשמו עם פרטים אישיים ואמתו את הזהות", icon: Users },
              { step: "2", title: "שליחת בקשה", desc: "שלחו בקשה לאישור תושבות", icon: FileText },
              { step: "3", title: "קבלת האישור", desc: "קבלו את האישור הדיגיטלי מוכן להדפסה", icon: CheckCircle }
            ].map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.15 }}
                viewport={{ once: true }}
                className="text-center relative"
              >
                {/* Connection line */}
                {index < 2 && (
                  <div className="hidden md:block absolute top-8 left-0 w-full h-0.5 bg-gradient-to-l from-teal-500/50 to-transparent -translate-x-1/2"></div>
                )}
                
                <motion.div 
                  className="relative z-10 w-16 h-16 bg-gradient-to-br from-teal-500 to-emerald-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-teal-500/25"
                  whileHover={{ rotate: [0, -10, 10, 0], transition: { duration: 0.5 } }}
                >
                  <span className="text-2xl font-bold">{item.step}</span>
                </motion.div>
                <h3 className="text-xl font-heebo font-semibold text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-slate-400 font-assistant">
                  {item.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 py-20 px-6">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
          >
            <Card className="relative overflow-hidden bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 border-0 shadow-2xl shadow-teal-900/50">
              {/* Animated gradient overlay */}
              <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1IiBoZWlnaHQ9IjUiPgo8cmVjdCB3aWR0aD0iNSIgaGVpZ2h0PSI1IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuMDUiPjwvcmVjdD4KPC9zdmc+')] opacity-50"></div>
              <div className="absolute top-0 left-0 w-full h-full">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-white/5 rounded-full blur-3xl"></div>
                <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"></div>
              </div>
              
              <CardContent className="relative z-10 p-8 md:p-12 text-center">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  viewport={{ once: true }}
                >
                  <h2 className="text-2xl md:text-4xl font-heebo font-bold text-white mb-4">
                    מוכנים להתחיל?
                  </h2>
                  <p className="text-teal-100 mb-8 max-w-xl mx-auto text-lg">
                    הירשמו עכשיו והנפיקו אישור תושבות בקלות ובמהירות
                  </p>
                  <Link to="/register">
                    <Button 
                      data-testid="register-cta-btn"
                      size="lg" 
                      className="bg-white hover:bg-slate-100 text-teal-700 px-10 py-6 text-lg font-bold shadow-xl hover:shadow-2xl transition-all duration-300 group"
                    >
                      <Sparkles className="ml-2 h-5 w-5 group-hover:rotate-12 transition-transform" />
                      הרשמה למערכת
                      <ArrowLeft className="mr-2 h-5 w-5 group-hover:-translate-x-1 transition-transform" />
                    </Button>
                  </Link>
                </motion.div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 bg-slate-900/80 backdrop-blur-sm border-t border-slate-800 text-slate-400 py-8 px-6">
        <div className="container mx-auto text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            {logo ? (
              <img src={logo} alt="לוגו" className="h-8 w-8 object-contain" />
            ) : (
              <Building2 className="h-6 w-6 text-teal-500" />
            )}
            <span className="text-white font-heebo font-semibold">מועצה מקומית כפר ע'ג'ר</span>
          </div>
          <p className="text-sm text-slate-500">
            © {new Date().getFullYear()} כל הזכויות שמורות | רמת הגולן
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
