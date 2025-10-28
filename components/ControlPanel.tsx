import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getMessages, createMessage, updateMessage, deleteAllMessages } from '../services/messageService';
import { Message, Priority } from '../types';
import { MessageCard } from './MessageCard';
import { MessageForm } from './MessageForm';
import { Header } from './Header';
import { AuthContext } from '../contexts/AuthContext';
import { Eye, LogOut, Search, Home } from 'lucide-react';
import toast from 'react-hot-toast';

type FilterType = 'all' | 'active' | 'pinned' | 'expired';

export const ControlPanel: React.FC = () => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingMessage, setEditingMessage] = useState<Message | null>(null);
    const [filter, setFilter] = useState<FilterType>('active');
    const [searchTerm, setSearchTerm] = useState('');
    const [currentTime, setCurrentTime] = useState(new Date());

    const { logout } = React.useContext(AuthContext);

    const fetchMessages = useCallback(async () => {
        try {
            setLoading(true);
            const data = await getMessages();
            setMessages(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
        } catch (error) {
            toast.error("שגיאה בטעינת הודעות");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMessages();
    }, [fetchMessages]);
    
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const handleFormSubmit = async (messageData: Omit<Message, 'id'>) => {
        try {
            if (editingMessage) {
                await updateMessage(editingMessage.id, messageData);
                toast.success('ההודעה עודכנה בהצלחה');
            } else {
                await createMessage({ ...messageData, createdBy: 'admin' });
                toast.success('ההודעה פורסמה לכל המסכים');
            }
            setEditingMessage(null);
            fetchMessages();
        } catch (error) {
            toast.error('שגיאה בשמירת ההודעה');
        }
    };

    const handleEdit = (message: Message) => {
        setEditingMessage(message);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleTogglePin = async (message: Message) => {
        try {
            await updateMessage(message.id, { pinned: !message.pinned });
            toast.success(`נעיצה ${!message.pinned ? 'הופעלה' : 'בוטלה'}`);
            fetchMessages();
        } catch (error) {
            toast.error('שגיאה בעדכון נעיצה');
        }
    };

    const handleToggleActive = async (message: Message) => {
         try {
            await updateMessage(message.id, { active: !message.active, deletedAt: !message.active ? null : new Date().toISOString() });
            toast.success(`ההודעה ${!message.active ? 'פורסמה מחדש' : 'הועברה לארכיון'}`);
            fetchMessages();
        } catch (error) {
            toast.error('שגיאה בעדכון סטטוס הפרסום');
        }
    };

    const handleDeleteAll = async () => {
        if (window.confirm('פעולה זו תעביר לארכיון את כל ההודעות שאינן נעוצות. האם להמשיך?')) {
            try {
                await deleteAllMessages();
                toast.success('כל ההודעות הלא-נעוצות הועברו לארכיון');
                fetchMessages();
            } catch (error) {
                toast.error('שגיאה בארכוב ההודעות');
            }
        }
    };

    const filteredMessages = useMemo(() => {
        return messages
            .filter(msg => {
                if (filter === 'active') return msg.active && !msg.deletedAt;
                if (filter === 'pinned') return msg.pinned && !msg.deletedAt;
                if (filter === 'expired') return !!msg.deletedAt;
                return true; // 'all'
            })
            .filter(msg => msg.text.toLowerCase().includes(searchTerm.toLowerCase()));
    }, [messages, filter, searchTerm]);

    const filterOptions: { key: FilterType, label: string }[] = [
        { key: 'active', label: 'פעילות' },
        { key: 'pinned', label: 'נעוצות' },
        { key: 'expired', label: 'ארכיון' },
        { key: 'all', label: 'הכל' }
    ];

    const handleOpenDisplay = () => {
        // Construct the URL for the new tab, ensuring HashRouter compatibility.
        const displayUrl = `${window.location.pathname}#/display`;
        window.open(displayUrl, '_blank');
    };

    return (
        <div className="flex flex-col min-h-screen bg-gray-100 dark:bg-gray-900">
            <Header />
            <main className="flex-grow container mx-auto p-4 md:p-8">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-3xl font-bold">ניהול הודעות</h2>
                    <div className="flex items-center gap-2">
                         <Link to="/" className="flex items-center gap-2 bg-gray-200 dark:bg-gray-700 text-sm px-4 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors">
                            <Home size={16} />
                            <span>מסך הבית</span>
                        </Link>
                         <button onClick={handleOpenDisplay} className="flex items-center gap-2 bg-gray-200 dark:bg-gray-700 text-sm px-4 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors">
                            <Eye size={16} />
                            <span>תצוגת מסכים</span>
                        </button>
                        <button onClick={logout} className="flex items-center gap-2 bg-red-500 text-white text-sm px-4 py-2 rounded-lg hover:bg-red-600 transition-colors">
                            <LogOut size={16} />
                            <span>יציאה</span>
                        </button>
                    </div>
                </div>

                <MessageForm onSubmit={handleFormSubmit} initialData={editingMessage} onCancel={() => setEditingMessage(null)} />
                
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 my-8">
                    <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
                        <div className="relative w-full md:w-1/3">
                            <input
                                type="text"
                                placeholder="חיפוש הודעות..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full ps-10 p-2 bg-gray-100 dark:bg-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <Search size={20} className="absolute start-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        </div>
                        <div className="flex items-center gap-2 p-1 bg-gray-100 dark:bg-gray-700 rounded-lg">
                           {filterOptions.map(opt => (
                               <button 
                                key={opt.key}
                                onClick={() => setFilter(opt.key)}
                                className={`px-4 py-1.5 text-sm rounded-md transition-colors ${filter === opt.key ? 'bg-blue-600 text-white shadow' : 'hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                               >
                                {opt.label}
                               </button>
                           ))}
                        </div>
                    </div>
                </div>

                {loading ? <p>טוען...</p> : (
                    <div className="grid grid-cols-1 gap-6">
                        {filteredMessages.map(msg => (
                            <MessageCard
                                key={msg.id}
                                message={msg}
                                isAdmin
                                onEdit={handleEdit}
                                onTogglePin={handleTogglePin}
                                onToggleActive={handleToggleActive}
                                currentTime={currentTime}
                            />
                        ))}
                    </div>
                )}
                 {!loading && filteredMessages.length === 0 && (
                    <div className="text-center py-10 text-gray-500">
                        <p>לא נמצאו הודעות התואמות לסינון.</p>
                    </div>
                )}
            </main>
            <footer className="sticky bottom-0 bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm p-4 mt-8 border-t border-gray-200 dark:border-gray-700">
                <div className="container mx-auto flex justify-end">
                    <button onClick={handleDeleteAll} className="bg-red-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition-colors">
                        ארכב את כל ההודעות
                    </button>
                </div>
            </footer>
        </div>
    );
};