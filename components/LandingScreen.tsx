import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Monitor } from 'lucide-react';

export const LandingScreen: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 dark:bg-gray-900 p-4 text-center">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">מרכז הפעלה ע'ג'ר</h1>
        <h2 className="text-xl md:text-2xl text-gray-600 dark:text-gray-400 mb-12">רשות מקומית ע'ג'ר</h2>

        <div className="flex flex-col md:flex-row gap-6">
            <Link to="/control" className="group flex flex-col items-center justify-center p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 w-64 h-64">
                <Shield size={64} className="text-blue-500 mb-4 group-hover:scale-110 transition-transform"/>
                <h3 className="text-2xl font-bold">מסך בקרה</h3>
                <p className="text-gray-500 dark:text-gray-400 mt-2">ניהול הודעות המערכת</p>
            </Link>

            <Link to="/display" className="group flex flex-col items-center justify-center p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 w-64 h-64">
                <Monitor size={64} className="text-green-500 mb-4 group-hover:scale-110 transition-transform"/>
                <h3 className="text-2xl font-bold">מסך תצוגה</h3>
                <p className="text-gray-500 dark:text-gray-400 mt-2">צפייה בהודעות פעילות</p>
            </Link>
        </div>
         <p className="text-center text-sm text-gray-500 mt-12">
            כל הזכויות שמורות לרשות ע'ג'ר
        </p>
    </div>
  );
};
