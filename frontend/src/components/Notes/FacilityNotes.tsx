import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { StickyNote, X, Save, Trash2, Clock, Edit3 } from 'lucide-react';

interface Note {
  id: string;
  facilityId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

interface FacilityNotesProps {
  facilityId: string;
  facilityName: string;
}

const NOTES_STORAGE_KEY = 'nhs-locator-facility-notes';

export default function FacilityNotes({ facilityId, facilityName }: FacilityNotesProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const [content, setContent] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  // Load note from localStorage
  useEffect(() => {
    const savedNotes = localStorage.getItem(NOTES_STORAGE_KEY);
    if (savedNotes) {
      const notes: Note[] = JSON.parse(savedNotes);
      const existingNote = notes.find(n => n.facilityId === facilityId);
      if (existingNote) {
        setNote(existingNote);
        setContent(existingNote.content);
      }
    }
  }, [facilityId]);

  const saveNote = () => {
    const savedNotes = localStorage.getItem(NOTES_STORAGE_KEY);
    let notes: Note[] = savedNotes ? JSON.parse(savedNotes) : [];

    const now = new Date().toISOString();

    if (note) {
      // Update existing note
      notes = notes.map(n => 
        n.id === note.id 
          ? { ...n, content, updatedAt: now }
          : n
      );
      setNote({ ...note, content, updatedAt: now });
    } else {
      // Create new note
      const newNote: Note = {
        id: `note-${Date.now()}`,
        facilityId,
        content,
        createdAt: now,
        updatedAt: now,
      };
      notes.push(newNote);
      setNote(newNote);
    }

    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    setIsEditing(false);
  };

  const deleteNote = () => {
    if (!note) return;

    const savedNotes = localStorage.getItem(NOTES_STORAGE_KEY);
    if (savedNotes) {
      const notes: Note[] = JSON.parse(savedNotes);
      const filteredNotes = notes.filter(n => n.id !== note.id);
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(filteredNotes));
    }

    setNote(null);
    setContent('');
    setIsEditing(false);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const hasNote = note && note.content.trim().length > 0;

  return (
    <>
      {/* Note Indicator Button */}
      <button
        onClick={() => {
          setIsOpen(true);
          if (!hasNote) setIsEditing(true);
        }}
        className={`p-2 rounded-lg transition-colors ${
          hasNote 
            ? 'bg-amber-100 text-amber-600 hover:bg-amber-200' 
            : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
        }`}
        title={hasNote ? 'View note' : 'Add note'}
      >
        <StickyNote className="w-5 h-5" />
      </button>

      {/* Notes Modal */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/50 z-50"
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 
                       sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-md z-50"
            >
              <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <StickyNote className="w-5 h-5 text-amber-500" />
                    <div>
                      <h2 className="font-semibold text-slate-800">Personal Notes</h2>
                      <p className="text-xs text-slate-500 truncate max-w-[200px]">{facilityName}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsOpen(false)}
                    className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5 text-slate-400" />
                  </button>
                </div>

                {/* Content */}
                <div className="p-6">
                  {isEditing ? (
                    <>
                      <textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Add your personal notes about this facility...

Examples:
• Doctor I usually see
• Parking tips
• Best times to visit
• Specific services used"
                        className="w-full h-40 p-4 border border-slate-200 rounded-xl resize-none 
                                 focus:outline-none focus:ring-2 focus:ring-nhs-blue/30 focus:border-nhs-blue
                                 text-slate-700 placeholder:text-slate-400"
                        autoFocus
                      />
                      
                      <div className="flex gap-2 mt-4">
                        <button
                          onClick={saveNote}
                          disabled={!content.trim()}
                          className="flex-1 flex items-center justify-center gap-2 py-3 bg-nhs-blue 
                                   hover:bg-nhs-dark-blue text-white font-medium rounded-xl 
                                   transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Save className="w-4 h-4" />
                          Save Note
                        </button>
                        <button
                          onClick={() => {
                            setIsEditing(false);
                            setContent(note?.content || '');
                          }}
                          className="px-4 py-3 hover:bg-slate-100 text-slate-600 font-medium 
                                   rounded-xl transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </>
                  ) : hasNote ? (
                    <>
                      {/* Note Content */}
                      <div className="bg-amber-50 rounded-xl p-4 mb-4">
                        <p className="text-slate-700 whitespace-pre-wrap">{note.content}</p>
                      </div>

                      {/* Timestamps */}
                      <div className="flex items-center gap-4 text-xs text-slate-400 mb-4">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Updated {formatDate(note.updatedAt)}</span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2">
                        <button
                          onClick={() => setIsEditing(true)}
                          className="flex-1 flex items-center justify-center gap-2 py-3 bg-slate-100 
                                   hover:bg-slate-200 text-slate-700 font-medium rounded-xl transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                          Edit Note
                        </button>
                        <button
                          onClick={deleteNote}
                          className="px-4 py-3 hover:bg-red-50 text-red-500 font-medium 
                                   rounded-xl transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-8">
                      <StickyNote className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                      <p className="text-slate-500 mb-4">No notes yet</p>
                      <button
                        onClick={() => setIsEditing(true)}
                        className="px-6 py-2.5 bg-nhs-blue hover:bg-nhs-dark-blue text-white 
                                 font-medium rounded-xl transition-colors"
                      >
                        Add a Note
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

// Hook to get all notes
export function useAllNotes(): Note[] {
  const savedNotes = localStorage.getItem(NOTES_STORAGE_KEY);
  return savedNotes ? JSON.parse(savedNotes) : [];
}

// Hook to check if facility has note
export function useFacilityNote(facilityId: string): Note | null {
  const savedNotes = localStorage.getItem(NOTES_STORAGE_KEY);
  if (!savedNotes) return null;
  
  const notes: Note[] = JSON.parse(savedNotes);
  return notes.find(n => n.facilityId === facilityId) || null;
}
