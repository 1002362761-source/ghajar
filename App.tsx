import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import { LandingScreen } from './components/LandingScreen';
import { DisplayScreen } from './components/DisplayScreen';
import { ControlPanel } from './components/ControlPanel';
import { LoginScreen } from './components/LoginScreen';
import { AuthContext, AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = React.useContext(AuthContext);
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
};

function App() {
  return (
    <ThemeProvider>
        <AuthProvider>
            <div className="min-h-screen font-sans">
                <Toaster position="bottom-center" toastOptions={{
                    className: 'bg-gray-800 text-white shadow-lg rounded-lg',
                    style: { direction: 'rtl' },
                }} />
                <HashRouter>
                    <Routes>
                        <Route path="/" element={<LandingScreen />} />
                        <Route path="/display" element={<DisplayScreen />} />
                        <Route path="/login" element={<LoginScreen />} />
                        <Route path="/control" element={
                            <ProtectedRoute>
                                <ControlPanel />
                            </ProtectedRoute>
                        } />
                    </Routes>
                </HashRouter>
            </div>
        </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
