import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getMessages } from '../services/messageService';
import { Message, Priority } from '../types';
import { MessageCard, priorityConfig } from './MessageCard';
import { Header } from './Header';
import { hasExpired, formatTime } from '../utils/timeUtils';
import { Server, Home, List, MonitorPlay } from 'lucide-react';

const POLLING_INTERVAL = 5000; // 5 seconds
const FULLSCREEN_CAROUSEL_INTERVAL = 15000; // 15 seconds

const FullscreenMessageCard: React.FC<{ message: Message; isTransitioning: boolean }> = ({ message, isTransitioning }) => {
    const config = priorityConfig[message.priority];
    const priorityIcon = React.cloneElement(config.icon, { className: 'w-12 h-12 md:w-16 md:h-16' });

    return (
        <div className={`fixed inset-0 flex items-center justify-center p-4 md:p-8 transition-opacity duration-500 ${isTransitioning ? 'opacity-0' : 'opacity-100'} ${config.cardClass}`}>
            <div className="w-full h-full flex flex-col items-center justify-center text-center text-gray-900 dark:text-gray-100">
                <div className="flex items-center gap-4 mb-8">
                    {priorityIcon}
                    <span className={`px-4 py-2 md:px-6 md:py-3 text-2xl md:text-4xl font-semibold rounded-full ${config.tagClass}`}>
                        חשיבות {config.label}
                    </span>
                </div>
                <div
                    className="text-4xl md:text-6xl lg:text-8xl font-bold message-content-fullscreen flex-grow flex items-center justify-center [&_p]:my-4 [&_strong]:text-yellow-400 [&_b]:text-yellow-400 dark:[&_strong]:text-yellow-300 dark:[&_b]:text-yellow-300"
                    dangerouslySetInnerHTML={{ __html: message.text }}
                />
                 <div className="absolute bottom-4 md:bottom-8 text-xl md:text-2xl opacity-75">
                    {formatTime(message.createdAt)}
                </div>
            </div>
        </div>
    );
};

export const DisplayScreen: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [viewMode, setViewMode] = useState<'list' | 'fullscreen'>('list');
  const [fullscreenIndex, setFullscreenIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const prevMessageIds = useRef(new Set<string>());

  const sortedMessages = useMemo(() => {
    return [...messages].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const priorityOrder = { [Priority.High]: 0, [Priority.Medium]: 1, [Priority.Low]: 2 };
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [messages]);

  const fetchAndFilterMessages = useCallback(async () => {
    try {
      const allMessages = await getMessages();
      const activeMessages = allMessages.filter(m => 
        m.active && !m.deletedAt && (!hasExpired(m) || m.pinned)
      );

      if (viewMode === 'fullscreen') {
        const newMessages = activeMessages.filter(m => !prevMessageIds.current.has(m.id));
        if (newMessages.length > 0) {
            const sorted = [...activeMessages].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            const latestNewMessageId = sorted[0].id;
            const newIndex = sorted.findIndex(m => m.id === latestNewMessageId);

            if (newIndex !== -1 && newIndex !== fullscreenIndex) {
                 setIsTransitioning(true);
                 setTimeout(() => {
                    setFullscreenIndex(newIndex);
                    setIsTransitioning(false);
                 }, 500);
            }
        }
      }
      
      setMessages(activeMessages);
      prevMessageIds.current = new Set(activeMessages.map(m => m.id));
      setError(null);
    } catch (e) {
      setError('שגיאה בטעינת ההודעות. מנסה שוב...');
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [viewMode, fullscreenIndex]);

  useEffect(() => {
    fetchAndFilterMessages();
    const interval = setInterval(fetchAndFilterMessages, POLLING_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchAndFilterMessages]);
  
  useEffect(() => {
    if (viewMode === 'fullscreen' && sortedMessages.length > 1) {
        const carouselInterval = setInterval(() => {
            setIsTransitioning(true);
            setTimeout(() => {
                setFullscreenIndex(prev => (prev + 1) % sortedMessages.length);
                setIsTransitioning(false);
            }, 500);
        }, FULLSCREEN_CAROUSEL_INTERVAL);
        return () => clearInterval(carouselInterval);
    }
  }, [viewMode, sortedMessages.length]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const noMessages = !loading && sortedMessages.length === 0;

  return (
    <div className="flex flex-col min-h-screen bg-gray-100 dark:bg-gray-900">
      {viewMode === 'list' && <Header />}
      <main className={`flex-grow ${viewMode === 'list' ? 'container mx-auto p-4 md:p-8' : ''}`}>
        {viewMode === 'list' && (
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-3xl font-bold">תצוגת הודעות</h2>
                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 p-1 bg-gray-200 dark:bg-gray-700 rounded-lg">
                        <button onClick={() => setViewMode('list')} className={`p-2 rounded-md transition-colors ${viewMode === 'list' ? 'bg-blue-600 text-white' : 'hover:bg-gray-300 dark:hover:bg-gray-600'}`}><List size={18}/></button>
                        <button onClick={() => setViewMode('fullscreen')} className={`p-2 rounded-md transition-colors ${viewMode === 'fullscreen' ? 'bg-blue-600 text-white' : 'hover:bg-gray-300 dark:hover:bg-gray-600'}`}><MonitorPlay size={18}/></button>
                    </div>
                    <Link to="/" className="flex items-center gap-2 bg-gray-200 dark:bg-gray-700 text-sm px-4 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors">
                        <Home size={16} />
                        <span className="hidden sm:inline">מסך הבית</span>
                    </Link>
                </div>
            </div>
        )}
        
        {loading && viewMode === 'list' && <p className="text-center">טוען הודעות...</p>}
        {error && <p className="text-center text-red-500">{error}</p>}
        
        {noMessages ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 dark:text-gray-400 mt-20">
            <Server size={64} className="mb-4" />
            <h2 className="text-2xl font-semibold">אין הודעות פעילות כרגע</h2>
            <p className="mt-2">המסך יתעדכן אוטומטית כשתתקבל הודעה חדשה.</p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="max-w-4xl mx-auto w-full flex flex-col items-center gap-6">
            {sortedMessages.map(msg => (
              <MessageCard key={msg.id} message={msg} currentTime={currentTime} />
            ))}
          </div>
        ) : (
            sortedMessages.length > 0 && <FullscreenMessageCard key={sortedMessages[fullscreenIndex].id} message={sortedMessages[fullscreenIndex]} isTransitioning={isTransitioning} />
        )}
      </main>
    </div>
  );
};