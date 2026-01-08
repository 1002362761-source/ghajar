import { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Download, Bell, X } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const API = process.env.REACT_APP_BACKEND_URL;

export const InstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    // Listen for install prompt
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    
    // Listen for successful install
    window.addEventListener('appinstalled', () => {
      setShowInstallPrompt(false);
      setIsInstalled(true);
      toast.success('האפליקציה הותקנה בהצלחה!');
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      toast.success('מתקין את האפליקציה...');
    }
    
    setDeferredPrompt(null);
    setShowInstallPrompt(false);
  };

  if (isInstalled || !showInstallPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-80">
      <Card className="bg-teal-700 text-white border-none shadow-lg">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Download className="h-8 w-8" />
              <div>
                <p className="font-bold">התקן את האפליקציה</p>
                <p className="text-sm opacity-90">גישה מהירה מהמסך הראשי</p>
              </div>
            </div>
            <button 
              onClick={() => setShowInstallPrompt(false)}
              className="text-white/70 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <Button 
            onClick={handleInstallClick}
            className="w-full mt-3 bg-white text-teal-700 hover:bg-teal-50"
          >
            התקן עכשיו
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export const PushNotificationManager = ({ user, getAuthHeaders }) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkSubscription();
  }, [user]);

  const checkSubscription = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      
      if (subscription) {
        setIsSubscribed(true);
      } else if (user && Notification.permission === 'default') {
        // Show prompt after a delay if not subscribed
        setTimeout(() => setShowPrompt(true), 5000);
      }
    } catch (error) {
      console.error('Error checking push subscription:', error);
    }
  };

  const subscribeToPush = async () => {
    setLoading(true);
    
    try {
      // Request notification permission
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('נדרשת הרשאה להתראות');
        setShowPrompt(false);
        return;
      }

      // Get VAPID key
      const vapidResponse = await axios.get(`${API}/api/push/vapid-key`);
      const vapidPublicKey = vapidResponse.data.publicKey;

      // Subscribe to push
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
      });

      // Send subscription to server
      await axios.post(`${API}/api/push/subscribe`, {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: arrayBufferToBase64(subscription.getKey('p256dh')),
          auth: arrayBufferToBase64(subscription.getKey('auth'))
        }
      }, { headers: getAuthHeaders() });

      setIsSubscribed(true);
      setShowPrompt(false);
      toast.success('נרשמת להתראות בהצלחה!');
    } catch (error) {
      console.error('Error subscribing to push:', error);
      toast.error('שגיאה בהרשמה להתראות');
    } finally {
      setLoading(false);
    }
  };

  const unsubscribeFromPush = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      
      if (subscription) {
        await subscription.unsubscribe();
        await axios.delete(`${API}/api/push/unsubscribe`, { headers: getAuthHeaders() });
      }
      
      setIsSubscribed(false);
      toast.success('בוטלה ההרשמה להתראות');
    } catch (error) {
      console.error('Error unsubscribing:', error);
    }
  };

  if (!user || !('PushManager' in window)) return null;

  if (showPrompt && !isSubscribed) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-80">
        <Card className="bg-blue-600 text-white border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <Bell className="h-8 w-8" />
                <div>
                  <p className="font-bold">הפעל התראות</p>
                  <p className="text-sm opacity-90">קבל עדכונים בזמן אמת</p>
                </div>
              </div>
              <button 
                onClick={() => setShowPrompt(false)}
                className="text-white/70 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <Button 
              onClick={subscribeToPush}
              disabled={loading}
              className="w-full mt-3 bg-white text-blue-600 hover:bg-blue-50"
            >
              {loading ? 'מפעיל...' : 'הפעל התראות'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
};

// Helper functions
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export default { InstallPrompt, PushNotificationManager };
