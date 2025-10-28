import React, { useState, useEffect, useRef } from 'react';
import { Message, Priority } from '../types';
import { Send, X, Bold, Italic, Underline, Palette } from 'lucide-react';

interface MessageFormProps {
    onSubmit: (messageData: Omit<Message, 'id'>) => void;
    initialData: Message | null;
    onCancel: () => void;
}

const durationOptions = [
    { label: '5 דקות', value: 5 * 60 },
    { label: '10 דקות', value: 10 * 60 },
    { label: '15 דקות', value: 15 * 60 },
    { label: '30 דקות', value: 30 * 60 },
    { label: 'שעה', value: 60 * 60 },
    { label: 'שעתיים', value: 2 * 60 * 60 },
    { label: '4 שעות', value: 4 * 60 * 60 },
    { label: '8 שעות', value: 8 * 60 * 60 },
    { label: 'תאריך מותאם', value: 'custom' },
];

const colors = ['#000000', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6'];
const emojis = ['🚨', '⚠️', '✅', '➡️', '📢', 'ℹ️'];

const EditorToolbar: React.FC<{ onFormat: (cmd: string, val?: string) => void, onInsertEmoji: (emoji: string) => void }> = ({ onFormat, onInsertEmoji }) => (
    <div className="flex flex-wrap items-center gap-2 border dark:border-gray-600 rounded-t-lg p-2 bg-gray-50 dark:bg-gray-700">
        <button type="button" onClick={() => onFormat('bold')} className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-600"><Bold size={18}/></button>
        <button type="button" onClick={() => onFormat('italic')} className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-600"><Italic size={18}/></button>
        <button type="button" onClick={() => onFormat('underline')} className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-600"><Underline size={18}/></button>
        <div className="w-px h-6 bg-gray-300 dark:bg-gray-500 mx-1"></div>
        {colors.map(color => (
            <button key={color} type="button" onClick={() => onFormat('foreColor', color)} className="w-6 h-6 rounded-full border border-gray-300" style={{ backgroundColor: color }}></button>
        ))}
        <div className="w-px h-6 bg-gray-300 dark:bg-gray-500 mx-1"></div>
        {emojis.map(emoji => (
            <button key={emoji} type="button" onClick={() => onInsertEmoji(emoji)} className="p-1 text-2xl rounded hover:bg-gray-200 dark:hover:bg-gray-600">{emoji}</button>
        ))}
    </div>
);


export const MessageForm: React.FC<MessageFormProps> = ({ onSubmit, initialData, onCancel }) => {
    const [text, setText] = useState('');
    const [priority, setPriority] = useState<Priority>(Priority.Medium);
    const [pinned, setPinned] = useState(false);
    const [duration, setDuration] = useState<string | number>(30 * 60);
    const [customDateTime, setCustomDateTime] = useState('');
    const editorRef = useRef<HTMLDivElement>(null);

    const isEditing = !!initialData;

    useEffect(() => {
        if (initialData) {
            setText(initialData.text);
            if (editorRef.current) editorRef.current.innerHTML = initialData.text;
            setPriority(initialData.priority);
            setPinned(initialData.pinned);
            setDuration(30 * 60);
            setCustomDateTime('');
        } else {
            if (editorRef.current) editorRef.current.innerHTML = '';
            setText('');
            setPriority(Priority.Medium);
            setPinned(false);
            setDuration(30 * 60);
            setCustomDateTime('');
        }
    }, [initialData]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!text.trim()) {
            alert('תוכן ההודעה הוא שדה חובה.');
            return;
        }

        let expiresAt: string | null = null;
        if (!pinned) {
            if (duration === 'custom') {
                if(customDateTime) expiresAt = new Date(customDateTime).toISOString();
            } else if (typeof duration === 'number') {
                expiresAt = new Date(Date.now() + duration * 1000).toISOString();
            }
        }
        
        onSubmit({
            text,
            priority,
            pinned,
            expiresAt,
            active: true,
            createdBy: 'admin',
            updatedAt: '', 
            createdAt: '',
            deletedAt: null,
        });

        if (!isEditing) {
            if(editorRef.current) editorRef.current.innerHTML = '';
            setText('');
            setPriority(Priority.Medium);
            setPinned(false);
            setDuration(30 * 60);
            setCustomDateTime('');
        }
    };
    
    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            handleSubmit(e as any);
        }
    };

    const handleContentChange = (e: React.FormEvent<HTMLDivElement>) => {
        setText(e.currentTarget.innerHTML);
    };
    
    const handleFormat = (command: string, value: string | null = null) => {
        document.execCommand(command, false, value);
        editorRef.current?.focus();
    };

    const handleInsertEmoji = (emoji: string) => {
        const emojiHtml = `<span style="font-size: 1.5em; line-height: 1; vertical-align: middle;">${emoji}</span>`;
        document.execCommand('insertHTML', false, emojiHtml);
        editorRef.current?.focus();
    };

    return (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <h3 className="text-xl font-bold mb-4">{isEditing ? 'עריכת הודעה' : 'יצירת הודעה חדשה'}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="message-text" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">תוכן ההודעה</label>
                    <EditorToolbar onFormat={handleFormat} onInsertEmoji={handleInsertEmoji} />
                    <div
                        id="message-text"
                        ref={editorRef}
                        contentEditable
                        onInput={handleContentChange}
                        onKeyDown={handleKeyDown}
                        className="w-full p-3 min-h-[120px] bg-gray-100 dark:bg-gray-700 rounded-b-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">חשיבות</label>
                        <select
                            value={priority}
                            onChange={e => setPriority(e.target.value as Priority)}
                            className="w-full p-2 bg-gray-100 dark:bg-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value={Priority.Low}>נמוכה</option>
                            <option value={Priority.Medium}>בינונית</option>
                            <option value={Priority.High}>גבוהה</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">משך הצגה</label>
                        <select
                            value={duration}
                            onChange={e => setDuration(e.target.value === 'custom' ? 'custom' : Number(e.target.value))}
                            disabled={pinned}
                            className="w-full p-2 bg-gray-100 dark:bg-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                        >
                            {durationOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {duration === 'custom' && !pinned && (
                     <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">תאריך ושעת תפוגה</label>
                        <input
                            type="datetime-local"
                            value={customDateTime}
                            onChange={e => setCustomDateTime(e.target.value)}
                            className="w-full p-2 bg-gray-100 dark:bg-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                )}
                
                <div className="flex items-center">
                    <input
                        id="pinned"
                        type="checkbox"
                        checked={pinned}
                        onChange={e => setPinned(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="pinned" className="ms-2 block text-sm text-gray-900 dark:text-gray-100">
                        נעץ הודעה (מתעלם מתפוגה)
                    </label>
                </div>
                
                <div className="flex justify-end gap-2 pt-4">
                    {isEditing && (
                         <button type="button" onClick={onCancel} className="bg-gray-500 text-white font-bold py-2 px-4 rounded-lg hover:bg-gray-600 transition-colors flex items-center gap-2">
                            <X size={18}/>
                            <span>ביטול</span>
                        </button>
                    )}
                    <button type="submit" className="bg-blue-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2">
                        <Send size={18}/>
                        <span>{isEditing ? 'שמור שינויים' : 'פרסם הודעה'}</span>
                    </button>
                </div>
            </form>
        </div>
    );
};