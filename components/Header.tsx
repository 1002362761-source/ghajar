
import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Sun, Moon, Wifi, WifiOff } from 'lucide-react';

export const Header: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <header className="bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm p-4 shadow-md sticky top-0 z-50">
      <div className="container mx-auto flex justify-between items-center">
        <div className="flex items-center gap-3">
          {isOnline ? (
            <div className="flex items-center gap-2 text-green-500">
              <Wifi size={20} />
              <span className="hidden sm:inline">מחובר</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-red-500 animate-pulse">
              <WifiOff size={20} />
              <span className="hidden sm:inline">מנותק. מנסה להתחבר...</span>
            </div>
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-center">
          מרכז הפעלה ע'ג'ר - רשות ע'ג'ר
        </h1>

        <button
          onClick={toggleTheme}
          className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </div>
    </header>
  );
};
