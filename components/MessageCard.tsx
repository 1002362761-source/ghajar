import React from 'react';
import { Message, Priority } from '../types';
import { formatTime, getCountdown } from '../utils/timeUtils';
import { Pin, PinOff, AlertTriangle, AlertCircle, Info, Clock, Edit, Power, PowerOff } from 'lucide-react';

interface MessageCardProps {
  message: Message;
  isAdmin?: boolean;
  onEdit?: (message: Message) => void;
  onTogglePin?: (message: Message) => void;
  onToggleActive?: (message: Message) => void;
  currentTime: Date;
}

export const priorityConfig = {
  [Priority.High]: {
    label: 'גבוהה',
    icon: <AlertTriangle className="w-5 h-5 text-red-500" />,
    cardClass: 'border-red-500/50 bg-high-light dark:bg-high-dark',
    tagClass: 'bg-red-500 text-white',
  },
  [Priority.Medium]: {
    label: 'בינונית',
    icon: <AlertCircle className="w-5 h-5 text-amber-500" />,
    cardClass: 'border-amber-500/50 bg-medium-light dark:bg-medium-dark',
    tagClass: 'bg-amber-500 text-white',
  },
  [Priority.Low]: {
    label: 'נמוכה',
    icon: <Info className="w-5 h-5 text-blue-500" />,
    cardClass: 'border-blue-500/50 bg-low-light dark:bg-low-dark',
    tagClass: 'bg-blue-500 text-white',
  },
};

export const MessageCard: React.FC<MessageCardProps> = ({ message, isAdmin = false, onEdit, onTogglePin, onToggleActive, currentTime }) => {
  const config = priorityConfig[message.priority];
  const countdown = getCountdown(message.expiresAt);

  const cardClasses = `
    w-full bg-white dark:bg-gray-800 rounded-xl shadow-lg border-s-4 p-4 md:p-6 flex flex-col gap-4 transition-all duration-300
    ${config.cardClass}
    ${message.deletedAt || !message.active ? 'opacity-50' : ''}
  `;
  
  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit?.(message);
  }

  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    onTogglePin?.(message);
  }

  const handleToggleActive = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleActive?.(message);
  }

  return (
    <div className={cardClasses}>
      <div className="flex justify-between items-start gap-4">
        <div className="flex items-center gap-3">
          {config.icon}
          <span className={`px-3 py-1 text-sm font-semibold rounded-full ${config.tagClass}`}>
            חשיבות {config.label}
          </span>
          {message.pinned && (
            <div className="flex items-center gap-1 text-blue-500 dark:text-blue-400">
              <Pin size={16} />
              <span className="text-sm font-semibold">נעוץ</span>
            </div>
          )}
        </div>
        <div className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
          {formatTime(message.createdAt)}
        </div>
      </div>
      
      <div
        className="text-lg md:text-xl text-gray-800 dark:text-gray-200 flex-grow message-content"
        dangerouslySetInnerHTML={{ __html: message.text }}
      />

      <div className="flex justify-between items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
        <div className="flex items-center gap-2">
            {message.expiresAt && !message.pinned && (
            <>
                <Clock size={16} />
                <span>{countdown === 'פג תוקף' ? 'פג תוקף' : `תפוגה בעוד: ${countdown}`}</span>
            </>
            )}
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <button onClick={handleToggleActive} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" title={message.active ? "בטל פרסום" : "פרסם מחדש"}>
              {message.active ? <PowerOff size={18} className="text-red-500"/> : <Power size={18} className="text-green-500"/>}
            </button>
            <button onClick={handleTogglePin} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" title={message.pinned ? "בטל נעיצה" : "נעץ הודעה"}>
              {message.pinned ? <PinOff size={18} /> : <Pin size={18} />}
            </button>
            <button onClick={handleEdit} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" title="עריכה">
              <Edit size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};