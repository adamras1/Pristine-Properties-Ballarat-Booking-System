import { useState, useEffect, useRef } from 'react';
import { NotebookPen, X, ChevronLeft, ChevronRight, Plus, Save, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { DayNote } from '../types';

function formatDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function todayStr(): string {
  return new Date().toISOString().split('T')[0];
}

function offsetDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return dt.toISOString().split('T')[0];
}

export default function DayNotes() {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayStr());
  const [notes, setNotes] = useState<DayNote[]>([]);
  const [addingValue, setAddingValue] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) loadNotes(date);
  }, [date, open]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const loadNotes = async (d: string) => {
    const { data } = await supabase
      .from('day_notes')
      .select('*')
      .eq('note_date', d)
      .order('created_at');
    setNotes((data as DayNote[]) || []);
  };

  const addNote = async () => {
    if (!addingValue.trim()) { setAdding(false); return; }
    setSaving(true);
    const { data } = await supabase
      .from('day_notes')
      .insert({ note_date: date, content: addingValue.trim() })
      .select()
      .maybeSingle();
    setSaving(false);
    if (data) setNotes(prev => [...prev, data as DayNote]);
    setAddingValue('');
    setAdding(false);
  };

  const saveEdit = async (id: string) => {
    if (!editingValue.trim()) { deleteNote(id); return; }
    setSaving(true);
    await supabase
      .from('day_notes')
      .update({ content: editingValue.trim(), updated_at: new Date().toISOString() })
      .eq('id', id);
    setSaving(false);
    setNotes(prev => prev.map(n => n.id === id ? { ...n, content: editingValue.trim() } : n));
    setEditingId(null);
  };

  const deleteNote = async (id: string) => {
    await supabase.from('day_notes').delete().eq('id', id);
    setNotes(prev => prev.filter(n => n.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const isToday = date === todayStr();

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => setOpen(o => !o)}
        className={`
          flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150
          ${open
            ? 'bg-teal-700 text-white'
            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm'
          }
        `}
      >
        <NotebookPen className="w-4 h-4" />
        <span className="hidden sm:inline">Day Notes</span>
        {notes.length > 0 && !open && (
          <span className="w-1.5 h-1.5 rounded-full bg-teal-500 flex-shrink-0" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-xl z-50 flex flex-col max-h-[480px]">
          {/* Date nav */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 flex-shrink-0">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setDate(d => offsetDate(d, -1))}
                className="p-1 rounded hover:bg-slate-100 text-slate-500"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setDate(todayStr())}
                className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                  isToday ? 'bg-teal-100 text-teal-800' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {isToday ? 'Today' : 'Go to today'}
              </button>
              <button
                onClick={() => setDate(d => offsetDate(d, 1))}
                className="p-1 rounded hover:bg-slate-100 text-slate-500"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 pt-2 pb-1 flex-shrink-0">
            <p className="text-xs text-slate-500 font-medium">{formatDisplay(date)}</p>
          </div>

          {/* Notes list */}
          <div className="overflow-y-auto flex-1 px-4 pb-2 space-y-2">
            {notes.length === 0 && !adding && (
              <p className="text-xs text-slate-400 py-2">No notes for this day yet.</p>
            )}

            {notes.map(n => (
              editingId === n.id ? (
                <div key={n.id} className="bg-amber-50 border border-amber-200 rounded-lg p-2">
                  <textarea
                    autoFocus
                    value={editingValue}
                    onChange={e => setEditingValue(e.target.value)}
                    rows={3}
                    className="w-full text-sm text-slate-700 resize-none bg-transparent focus:outline-none placeholder-slate-400"
                  />
                  <div className="flex items-center justify-between mt-1.5">
                    <button
                      onClick={() => deleteNote(n.id)}
                      className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 px-1.5 py-0.5 rounded hover:bg-red-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setEditingId(null)}
                        className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1 rounded"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => saveEdit(n.id)}
                        disabled={saving}
                        className="flex items-center gap-1 text-xs bg-teal-700 text-white px-2.5 py-1 rounded hover:bg-teal-800 disabled:opacity-50"
                      >
                        <Save className="w-3 h-3" />
                        {saving ? '...' : 'Save'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key={n.id}
                  onClick={() => { setEditingId(n.id); setEditingValue(n.content); setAdding(false); }}
                  className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 cursor-pointer hover:bg-amber-100 transition-colors group"
                >
                  <div className="flex items-start gap-2">
                    <NotebookPen className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-800 leading-snug flex-1">{n.content}</p>
                  </div>
                </div>
              )
            ))}

            {adding && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2">
                <textarea
                  autoFocus
                  value={addingValue}
                  onChange={e => setAddingValue(e.target.value)}
                  rows={3}
                  className="w-full text-sm text-slate-700 resize-none bg-transparent focus:outline-none placeholder-slate-400"
                  placeholder="Write a note..."
                />
                <div className="flex gap-1.5 justify-end mt-1.5">
                  <button
                    onClick={() => { setAdding(false); setAddingValue(''); }}
                    className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1 rounded"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={addNote}
                    disabled={saving}
                    className="flex items-center gap-1 text-xs bg-teal-700 text-white px-2.5 py-1 rounded hover:bg-teal-800 disabled:opacity-50"
                  >
                    <Save className="w-3 h-3" />
                    {saving ? '...' : 'Save'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Add note button */}
          {!adding && (
            <div className="px-4 py-3 border-t border-slate-100 flex-shrink-0">
              <button
                onClick={() => { setAdding(true); setEditingId(null); }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Note
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
