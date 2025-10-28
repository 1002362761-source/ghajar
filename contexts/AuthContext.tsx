import React, { createContext, useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';

const CONTROL_PANEL_PASSWORD = process.env.CONTROL_PANEL_PASSWORD || '279279';
const INACTIVITY_TIMEOUT = 10 * 60 * 1000; // 10 minutes

interface AuthContextType {
  isAuthenticated: boolean;
  login: (password: string) => boolean;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  login: () => false,
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const inactivityTimer = useRef<number | null>(null);
  
  const logout = useCallback(() => {
    setIsAuthenticated(false);
    if (inactivityTimer.current) {
        window.clearTimeout(inactivityTimer.current);
    }
    toast.success('יצאת מהמערכת.');
  }, []);

  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimer.current) {
      window.clearTimeout(inactivityTimer.current);
    }
    inactivityTimer.current = window.setTimeout(() => {
        if(isAuthenticated) {
            toast.error('נותקת עקב חוסר פעילות.');
            logout();
        }
    }, INACTIVITY_TIMEOUT);
  }, [isAuthenticated, logout]);


  useEffect(() => {
    if (isAuthenticated) {
      resetInactivityTimer();
      window.addEventListener('mousemove', resetInactivityTimer);
      window.addEventListener('keypress', resetInactivityTimer);
    }

    return () => {
      window.removeEventListener('mousemove', resetInactivityTimer);
      window.removeEventListener('keypress', resetInactivityTimer);
      if (inactivityTimer.current) {
        clearTimeout(inactivityTimer.current);
      }
    };
  }, [isAuthenticated, resetInactivityTimer]);


  const login = (password: string): boolean => {
    if (password === CONTROL_PANEL_PASSWORD) {
      setIsAuthenticated(true);
      return true;
    }
    return false;
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
