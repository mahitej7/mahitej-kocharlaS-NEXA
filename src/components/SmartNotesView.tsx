import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  ListChecks,
  Loader2,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Wand2,
  X,
} from 'lucide-react';
import type { SmartNote } from '../types/workspace';
import { runNoteAiAction } from '../services/geminiClient';
import { copyTextToClipboard, formatRelativeTime } from '../services/storage';
import { ConfirmDialog } from './ConfirmDialog';

const NOTE_CATEGORIES = ['Work', 'Study', 'Ideas', 'Personal', 'Code'];

interface SmartNotesViewProps {
  notes: SmartNote[];
  selectedNoteId: string | null;
  onSelectNote: (noteId: string | null) => void;
  onCreateNote: (initial?: Partial<Pick<SmartNote, 'title' | 'content' | 'category'>>) => string;
  onUpdateNote: (noteId: string, patch: Partial<SmartNote>) => void;
  onDeleteNote: (noteId: string) => void;
  onRecordActivity: (label: string) => void;
}

export function SmartNotesView({
  notes,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onRecordActivity,
}: SmartNotesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [newTagInput, setNewTagInput] = useState('');
  const [aiLoading, setAiLoading] = useState<
    'summarize' | 'improve' | 'checklist' | 'title' | null
  >(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<{
    action: 'summarize' | 'improve' | 'checklist';
    text: string;
  } | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((note) => {
        if (categoryFilter !== 'All' && note.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [notes, searchQuery, categoryFilter]);

  const activeNote =
    notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || null;
  const activeNoteIdRef = useRef<string | null>(activeNote?.id || null);
  useEffect(() => {
    activeNoteIdRef.current = activeNote?.id || null;
  }, [activeNote?.id]);

  useEffect(() => {
    if (!selectedNoteId && filteredNotes.length > 0) {
      onSelectNote(filteredNotes[0].id);
    }
  }, [selectedNoteId, filteredNotes, onSelectNote]);

  useEffect(() => {
    setAiPreview(null);
    setAiError(null);
  }, [activeNote?.id]);

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote) return;
    const cleaned = newTagInput.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (!activeNote.tags.includes(cleaned)) {
      onUpdateNote(activeNote.id, { tags: [...activeNote.tags, cleaned] });
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!activeNote) return;
    onUpdateNote(activeNote.id, {
      tags: activeNote.tags.filter((t) => t !== tag),
    });
  };

  const handleRunAi = async (
    action: 'summarize' | 'improve' | 'checklist' | 'title'
  ) => {
    if (!activeNote || aiLoading) return;
    const targetNoteId = activeNote.id;
    const targetNoteTitle = activeNote.title;
    setAiError(null);
    setAiLoading(action);
    try {
      const result = await runNoteAiAction({
        action,
        title: targetNoteTitle,
        content: activeNote.content,
      });

      if (action === 'title') {
        const cleanTitle = result.replace(/^["']|["']$/g, '').trim();
        onUpdateNote(targetNoteId, { title: cleanTitle });
        onRecordActivity(`Generated note title: ${cleanTitle}`);
      } else {
        if (activeNoteIdRef.current === targetNoteId) {
          setAiPreview({ action, text: result });
        }
        onRecordActivity(
          `Ran AI ${action} on note: ${targetNoteTitle || 'Untitled'}`
        );
      }
    } catch (err) {
      if (activeNoteIdRef.current === targetNoteId) {
        setAiError(err instanceof Error ? err.message : 'AI note action failed.');
      }
    } finally {
      setAiLoading(null);
    }
  };

  const applyAiPreview = (mode: 'replace' | 'append') => {
    if (!activeNote || !aiPreview) return;
    const nextContent =
      mode === 'replace'
        ? aiPreview.text
        : `${activeNote.content.trim()}\n\n${aiPreview.text}`.trim();
    onUpdateNote(activeNote.id, { content: nextContent });
    setAiPreview(null);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#F8F9FB] lg:flex-row lg:overflow-hidden dark:bg-[#08090B]">
      {/* Left Notes Index */}
      <div className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-[#F4F5F8] lg:w-76 lg:border-r lg:border-b-0 dark:border-white/[0.08] dark:bg-[#0D0E11]">
        <div className="space-y-3 border-b border-slate-200 p-4 dark:border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
              Smart Notes
            </h2>
            <button
              type="button"
              onClick={() => {
                const newId = onCreateNote({
                  category: categoryFilter !== 'All' ? categoryFilter : 'Work',
                });
                onSelectNote(newId);
                onRecordActivity('Created a new note');
              }}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-[#3B62F6] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#2F54E8] whitespace-nowrap shrink-0 dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Note</span>
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#6B7280]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter notes or tags..."
              aria-label="Search notes"
              className="min-h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-[#6D8DFF]/60"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {['All', ...NOTE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200 dark:bg-[#191C23] dark:text-[#F4F5F7] dark:ring-white/[0.08]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#9298A5] dark:hover:text-[#F4F5F7]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-64 flex-1 overflow-y-auto p-2 lg:max-h-none">
          {filteredNotes.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <FileText className="mx-auto h-5 w-5 text-slate-300 dark:text-[#555B66]" />
              <p className="mt-2 text-xs text-slate-500 dark:text-[#9298A5]">
                {notes.length === 0 ? 'No notes saved yet.' : 'No matching notes.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {filteredNotes.map((note) => {
                const isSelected = activeNote?.id === note.id;
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => onSelectNote(note.id)}
                      className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-white shadow-2xs ring-1 ring-slate-200/90 dark:bg-[#191C23] dark:ring-white/[0.08]'
                          : 'hover:bg-slate-200/50 dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-slate-900 dark:text-[#F4F5F7]">
                          {note.title || 'Untitled Note'}
                        </span>
                        {note.pinned && (
                          <Pin className="h-3 w-3 shrink-0 text-[#3B62F6] dark:text-[#6D8DFF]" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-[#9298A5]">
                        {note.content.trim() || 'Empty note'}
                      </p>
                      <p className="mt-1 font-mono text-[10px] tabular-nums text-slate-400 dark:text-[#6B7280]">
                        {note.category} · {formatRelativeTime(note.updatedAt)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Right Editor Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#08090B]">
        {!activeNote ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <FileText className="h-8 w-8 text-slate-300 dark:text-[#555B66]" />
            <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F4F5F7]">
              Smart Notes Workspace
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-[#9298A5]">
              Draft structured notes and invoke NEXA AI to summarize, refine prose, generate titles, or build checklists.
            </p>
            <button
              type="button"
              onClick={() => {
                const newId = onCreateNote({
                  category: categoryFilter !== 'All' ? categoryFilter : 'Work',
                });
                onSelectNote(newId);
                onRecordActivity('Created a new note');
              }}
              className="mt-5 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#3B62F6] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#2F54E8] dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Note</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-y-auto px-5 py-6 sm:px-8">
            {/* Note Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeNote.category}
                  onChange={(e) =>
                    onUpdateNote(activeNote.id, { category: e.target.value })
                  }
                  aria-label="Note category"
                  className="min-h-8 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#F4F5F7] dark:focus:border-[#6D8DFF]"
                >
                  {NOTE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateNote(activeNote.id, { pinned: !activeNote.pinned })
                  }
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeNote.pinned
                      ? 'border-[#3B62F6]/35 bg-[#3B62F6]/10 text-[#3B62F6] dark:border-[#6D8DFF]/35 dark:bg-[#6D8DFF]/10 dark:text-[#6D8DFF]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  <Pin className="h-3 w-3" />
                  <span>{activeNote.pinned ? 'Pinned' : 'Pin'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDeleteConfirmId(activeNote.id)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>

            {/* AI Note Actions */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(aiLoading)}
                onClick={() => void handleRunAi('summarize')}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#3B62F6]/40 hover:text-[#3B62F6] disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#CBD5E1] dark:hover:border-[#6D8DFF]/40 dark:hover:bg-[#191C23] dark:hover:text-[#6D8DFF]"
              >
                {aiLoading === 'summarize' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6D8DFF]" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#3B62F6] dark:text-[#6D8DFF]" />
                )}
                <span>Summarize</span>
              </button>

              <button
                type="button"
                disabled={Boolean(aiLoading)}
                onClick={() => void handleRunAi('improve')}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#3B62F6]/40 hover:text-[#3B62F6] disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#CBD5E1] dark:hover:border-[#6D8DFF]/40 dark:hover:bg-[#191C23] dark:hover:text-[#6D8DFF]"
              >
                {aiLoading === 'improve' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6D8DFF]" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-[#3B62F6] dark:text-[#6D8DFF]" />
                )}
                <span>Improve Writing</span>
              </button>

              <button
                type="button"
                disabled={Boolean(aiLoading)}
                onClick={() => void handleRunAi('checklist')}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#3B62F6]/40 hover:text-[#3B62F6] disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#CBD5E1] dark:hover:border-[#6D8DFF]/40 dark:hover:bg-[#191C23] dark:hover:text-[#6D8DFF]"
              >
                {aiLoading === 'checklist' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6D8DFF]" />
                ) : (
                  <ListChecks className="h-3.5 w-3.5 text-[#3B62F6] dark:text-[#6D8DFF]" />
                )}
                <span>To Checklist</span>
              </button>

              <button
                type="button"
                disabled={Boolean(aiLoading)}
                onClick={() => void handleRunAi('title')}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#3B62F6]/40 hover:text-[#3B62F6] disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#CBD5E1] dark:hover:border-[#6D8DFF]/40 dark:hover:bg-[#191C23] dark:hover:text-[#6D8DFF]"
              >
                {aiLoading === 'title' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6D8DFF]" />
                ) : (
                  <TypeIcon className="h-3.5 w-3.5 text-[#3B62F6] dark:text-[#6D8DFF]" />
                )}
                <span>Generate Title</span>
              </button>
            </div>

            {aiError && (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{aiError}</span>
              </div>
            )}

            {aiPreview && (
              <div className="mt-4 rounded-xl border border-[#6D8DFF]/30 bg-[#6D8DFF]/[0.04] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-xs font-semibold text-[#3B62F6] dark:text-[#6D8DFF]">
                    AI{' '}
                    {aiPreview.action === 'summarize'
                      ? 'Summary'
                      : aiPreview.action === 'improve'
                      ? 'Improved Draft'
                      : 'Checklist'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextToClipboard(aiPreview.text);
                        if (ok) {
                          setCopiedPreview(true);
                          setTimeout(() => setCopiedPreview(false), 1500);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60 dark:text-[#CBD5E1] dark:hover:bg-[#191C23]"
                    >
                      {copiedPreview ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedPreview ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyAiPreview('append')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#191C23] dark:text-[#F4F5F7]"
                    >
                      Append
                    </button>
                    <button
                      type="button"
                      onClick={() => applyAiPreview('replace')}
                      className="rounded-md bg-[#3B62F6] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#2F54E8] dark:bg-[#6D8DFF] dark:text-[#08090B]"
                    >
                      Replace Note
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiPreview(null)}
                      aria-label="Dismiss AI preview"
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-[#F4F5F7]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <pre className="mt-2.5 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-[#F4F5F7]">
                  {aiPreview.text}
                </pre>
              </div>
            )}

            {/* Editorial Title & Inline Tags */}
            <div className="mt-6 space-y-2.5">
              <input
                type="text"
                value={activeNote.title}
                onChange={(e) =>
                  onUpdateNote(activeNote.id, { title: e.target.value })
                }
                placeholder="Untitled Note"
                aria-label="Note title"
                className="w-full bg-transparent font-display text-2xl font-semibold tracking-tight text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F4F5F7] dark:placeholder:text-[#555B66]"
              />

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                {activeNote.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-[#9298A5]"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`Remove tag ${tag}`}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <form onSubmit={handleAddTag} className="inline-flex items-center">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    placeholder="+ Add tag"
                    aria-label="Add tag"
                    className="w-24 bg-transparent font-mono text-[11px] text-slate-700 placeholder:text-slate-400 focus:w-32 focus:outline-none dark:text-[#CBD5E1] dark:placeholder:text-[#6B7280]"
                  />
                </form>
              </div>
            </div>

            <textarea
              value={activeNote.content}
              onChange={(e) =>
                onUpdateNote(activeNote.id, { content: e.target.value })
              }
              placeholder="Start writing..."
              aria-label="Note content"
              className="mt-5 min-h-[340px] flex-1 resize-none bg-transparent text-[15px] leading-[1.7] text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-[#E5E7EB] dark:placeholder:text-[#555B66]"
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteConfirmId)}
        title="Delete this note?"
        description="This permanently removes the note from your workspace."
        confirmLabel="Delete Note"
        onConfirm={() => {
          if (deleteConfirmId) {
            onDeleteNote(deleteConfirmId);
            onRecordActivity('Deleted a note');
          }
          setDeleteConfirmId(null);
        }}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
