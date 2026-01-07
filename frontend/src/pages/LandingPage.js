import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { FileText, Users, Shield, Clock, CheckCircle, Building2 } from "lucide-react";
import { motion } from "framer-motion";

const LandingPage = () => {
  const features = [
    {
      icon: FileText,
      title: "אישור תושבות דיגיטלי",
      description: "הנפקת אישורים מהירה ומאובטחת ישירות מהמערכת"
    },
    {
      icon: Clock,
      title: "זמין 24/7",
      description: "שלחו בקשות בכל עת, מכל מקום"
    },
    {
      icon: Shield,
      title: "מאובטח ומוגן",
      description: "אבטחה ברמה הגבוהה ביותר לנתונים שלכם"
    },
    {
      icon: CheckCircle,
      title: "עדכונים בזמן אמת",
      description: "קבלו עדכונים על סטטוס הבקשה"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-teal-700/90 to-teal-900/95 z-10"></div>
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-30"
          style={{ backgroundImage: "url('https://images.pexels.com/photos/35501453/pexels-photo-35501453.jpeg')" }}
        ></div>
        
        <div className="relative z-20 container mx-auto px-6 py-20 md:py-32">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <div className="flex items-center justify-center gap-3 mb-6">
              <Building2 className="h-12 w-12 text-amber-400" />
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-heebo font-bold text-white">
                מועצה מקומית ע'ג'ר
              </h1>
            </div>
            <p className="text-xl md:text-2xl text-teal-100 mb-4 font-assistant">
              מערכת הנפקת אישורי תושבות
            </p>
            <p className="text-lg text-teal-200/80 max-w-2xl mx-auto mb-10">
              מערכת דיגיטלית מתקדמת להנפקת אישורי תושבות לתושבי היישוב
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/login">
                <Button 
                  data-testid="resident-login-btn"
                  size="lg" 
                  className="bg-white text-teal-700 hover:bg-teal-50 px-8 py-6 text-lg font-semibold shadow-lg hover:shadow-xl transition-all"
                >
                  <Users className="ml-2 h-5 w-5" />
                  כניסת תושבים
                </Button>
              </Link>
              <Link to="/login?type=employee">
                <Button 
                  data-testid="employee-login-btn"
                  size="lg" 
                  variant="outline"
                  className="border-2 border-white text-white hover:bg-white/10 px-8 py-6 text-lg font-semibold"
                >
                  <Shield className="ml-2 h-5 w-5" />
                  כניסת עובדים
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
        
        {/* Wave Decoration */}
        <div className="absolute bottom-0 left-0 right-0 z-10 pointer-events-none">
          <svg viewBox="0 0 1440 120" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0 120L60 110C120 100 240 80 360 70C480 60 600 60 720 65C840 70 960 80 1080 85C1200 90 1320 90 1380 90L1440 90V120H1380C1320 120 1200 120 1080 120C960 120 840 120 720 120C600 120 480 120 360 120C240 120 120 120 60 120H0Z" fill="white"/>
          </svg>
        </div>
      </div>

      {/* Features Section */}
      <section className="py-20 px-6">
        <div className="container mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-heebo font-bold text-slate-900 mb-4">
              למה לבחור במערכת שלנו?
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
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
              >
                <Card className="h-full hover:shadow-lg transition-shadow border-0 shadow-md">
                  <CardContent className="p-6 text-center">
                    <div className="w-14 h-14 bg-teal-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <feature.icon className="h-7 w-7 text-teal-700" />
                    </div>
                    <h3 className="text-lg font-heebo font-semibold text-slate-900 mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-slate-600 font-assistant">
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
      <section className="py-20 px-6 bg-slate-50">
        <div className="container mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-heebo font-bold text-slate-900 mb-4">
              איך זה עובד?
            </h2>
          </motion.div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: "1", title: "הרשמה למערכת", desc: "הירשמו עם פרטים אישיים ואמתו את הזהות" },
              { step: "2", title: "שליחת בקשה", desc: "שלחו בקשה לאישור תושבות" },
              { step: "3", title: "קבלת האישור", desc: "קבלו את האישור הדיגיטלי ישירות למייל" }
            ].map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="text-center"
              >
                <div className="w-16 h-16 bg-teal-700 text-white rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold shadow-lg">
                  {item.step}
                </div>
                <h3 className="text-xl font-heebo font-semibold text-slate-900 mb-2">
                  {item.title}
                </h3>
                <p className="text-slate-600 font-assistant">
                  {item.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
          >
            <Card className="bg-gradient-to-br from-teal-700 to-teal-800 border-0 shadow-2xl overflow-hidden">
              <CardContent className="p-8 md:p-12 text-center relative">
                <div className="absolute top-0 left-0 w-full h-full bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10"></div>
                <div className="relative z-10">
                  <h2 className="text-2xl md:text-3xl font-heebo font-bold text-white mb-4">
                    מוכנים להתחיל?
                  </h2>
                  <p className="text-teal-100 mb-8 max-w-xl mx-auto">
                    הירשמו עכשיו והנפיקו אישור תושבות בקלות ובמהירות
                  </p>
                  <Link to="/register">
                    <Button 
                      data-testid="register-cta-btn"
                      size="lg" 
                      className="bg-amber-500 hover:bg-amber-400 text-slate-900 px-8 py-6 text-lg font-semibold shadow-lg"
                    >
                      הרשמה למערכת
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-8 px-6">
        <div className="container mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Building2 className="h-6 w-6 text-teal-500" />
            <span className="text-white font-heebo font-semibold">מועצה מקומית ע'ג'ר</span>
          </div>
          <p className="text-sm">
            © {new Date().getFullYear()} כל הזכויות שמורות
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
