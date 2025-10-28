import { Message, Priority } from '../types';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'ghajar_messages';

const seedData = (): Message[] => {
  const now = new Date();
  const deletedAt = now.toISOString();
  return [
    {
      id: uuidv4(),
      text: 'בדיקת מערכת: זוהי הודעה בעלת חשיבות גבוהה. יש לפעול בהתאם להנחיות.',
      priority: Priority.High,
      pinned: false,
      active: false,
      createdAt: new Date(now.getTime() - 5 * 60000).toISOString(),
      createdBy: 'system',
      updatedAt: new Date(now.getTime() - 5 * 60000).toISOString(),
      expiresAt: new Date(now.getTime() + 10 * 60000).toISOString(),
      deletedAt: deletedAt,
    },
    {
      id: uuidv4(),
      text: 'הודעה נעוצה: מידע זה יישאר בתצוגה עד להסרה ידנית.',
      priority: Priority.Medium,
      pinned: true,
      active: false,
      createdAt: new Date(now.getTime() - 10 * 60000).toISOString(),
      createdBy: 'system',
      updatedAt: new Date(now.getTime() - 10 * 60000).toISOString(),
      expiresAt: null,
      deletedAt: deletedAt,
    },
    {
      id: uuidv4(),
      text: 'עדכון תפעולי: עבודות תשתית יתקיימו מחר ברחוב הראשי בין השעות 09:00-16:00.',
      priority: Priority.Medium,
      pinned: false,
      active: false,
      createdAt: new Date(now.getTime() - 15 * 60000).toISOString(),
      createdBy: 'system',
      updatedAt: new Date(now.getTime() - 15 * 60000).toISOString(),
      expiresAt: new Date(now.getTime() + 30 * 60000).toISOString(),
      deletedAt: deletedAt,
    },
     {
      id: uuidv4(),
      text: 'מידע לציבור: הספרייה המקומית פתוחה היום עד השעה 18:00.',
      priority: Priority.Low,
      pinned: false,
      active: false,
      createdAt: new Date(now.getTime() - 20 * 60000).toISOString(),
      createdBy: 'system',
      updatedAt: new Date(now.getTime() - 20 * 60000).toISOString(),
      expiresAt: new Date(now.getTime() + 60 * 60000).toISOString(),
      deletedAt: deletedAt,
    },
  ];
};


const getAllMessagesFromStorage = (): Message[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    } else {
      const initialData = seedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialData));
      return initialData;
    }
  } catch (error) {
    console.error("Failed to read from localStorage", error);
    return [];
  }
};

const saveAllMessagesToStorage = (messages: Message[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch (error) {
    console.error("Failed to write to localStorage", error);
  }
};

export const getMessages = async (): Promise<Message[]> => {
  return new Promise(resolve => {
    setTimeout(() => {
        resolve(getAllMessagesFromStorage());
    }, 200);
  });
};

export const createMessage = async (newMessageData: Omit<Message, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): Promise<Message> => {
    return new Promise(resolve => {
        setTimeout(() => {
            const messages = getAllMessagesFromStorage();
            const now = new Date().toISOString();
            const message: Message = {
                ...newMessageData,
                id: uuidv4(),
                createdAt: now,
                updatedAt: now,
                deletedAt: null,
            };
            messages.push(message);
            saveAllMessagesToStorage(messages);
            resolve(message);
        }, 200);
    });
};


export const updateMessage = async (id: string, updates: Partial<Message>): Promise<Message | null> => {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            const messages = getAllMessagesFromStorage();
            const index = messages.findIndex(m => m.id === id);
            if (index !== -1) {
                messages[index] = { ...messages[index], ...updates, updatedAt: new Date().toISOString() };
                saveAllMessagesToStorage(messages);
                resolve(messages[index]);
            } else {
                reject(new Error("Message not found"));
            }
        }, 200);
    });
};

export const deleteAllMessages = async (): Promise<boolean> => {
    return new Promise(resolve => {
        setTimeout(() => {
            const messages = getAllMessagesFromStorage();
            const now = new Date().toISOString();
            const updatedMessages = messages.map(m => {
                if (m.pinned) {
                    return m; // Keep pinned messages unchanged
                }
                return { ...m, deletedAt: now, active: false };
            });
            saveAllMessagesToStorage(updatedMessages);
            resolve(true);
        }, 200);
    });
};