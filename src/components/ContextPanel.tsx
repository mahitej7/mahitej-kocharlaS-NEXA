import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  ChevronRight,
  Clock,
  FileText,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import type {
  ActivityEvent,
  Conversation,
  SmartNote,
  WorkspaceSection,
  WorkspaceTask,
} from '../types/workspace';
import { formatRelativeTime, getLocalTodayString, isTaskOverdue } from '../services/storage';

interface ContextPanelProps {
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseDesktop: () => void;
  onCloseMobile: () => void;
  tasks: WorkspaceTask[];
  notes: SmartNote[];
  conversations: Conversation[];
  activities: ActivityEvent[];
  onToggleTask: (taskId: string) => void;
  onCreateQuickNote: (text: string) => void;
  onOpenNote: (noteId: string) => void;
  onOpenConversation: (conversationId: string) => void;
  onNavigate: (section: WorkspaceSection) => void;
}

export function ContextPanel({
  desktopOpen,
  mobileOpen,
  onCloseDesktop,
  onCloseMobile,
  tasks,
  notes,
  conversations,
  activities,
  onToggleTask,
  onCreateQuickNote,
  onOpenNote,
  onOpenConversation,
  onNavigate,
}: ContextPanelProps) {
  const [quickNoteText, setQuickNoteText] = useState('');

  if (!desktopOpen && !mobileOpen) return null;

  const today = getLocalTodayString();
  const todaysTasks = tasks
    .filter(
      (t) =>
        !t.completed &&
        (t.dueDate === today || isTaskOverdue(t.dueDate, t.completed) || t.priority === 'high')
    )
    .slice(0, 5);

  const quickNotes = [...notes]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  const recentChats = [...conversations]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  const recentActivities = activities.slice(0, 5);

  const handleQuickNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickNoteText.trim();
    if (!trimmed) return;
    onCreateQuickNote(trimmed);
    setQuickNoteText('');
  };

  const renderPanelBody = (onCloseHandler: () => void) => (
    <div className="flex h-full flex-col bg-[#F4F5F8] dark:bg-[#0D0E11]">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5 dark:border-white/[0.08]">
        <span className="font-display text-xs font-semibold tracking-wide text-slate-700 dark:text-[#CBD5E1]">
          Context Inspector
        </span>
        <button
          type="button"
          onClick={onCloseHandler}
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
          aria-label="Close context panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-5">
        {/* Today's Tasks */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-500 dark:text-[#9298A5]">
              Today&apos;s Focus
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#3B62F6] transition-colors hover:text-[#2F54E8] dark:text-[#6D8DFF] dark:hover:text-[#8CA8FF]"
            >
              <span>All tasks</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {todaysTasks.length === 0 ? (
            <p className="text-xs leading-relaxed text-slate-500 dark:text-[#636A79]">
              No urgent or due-today tasks pending.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {todaysTasks.map((task) => {
                const overdue = isTaskOverdue(task.dueDate, task.completed);
                return (
                  <li
                    key={task.id}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-white p-2.5 transition-colors hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#121419] dark:hover:border-white/[0.14]"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={`Mark "${task.title}" completed`}
                      className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 text-transparent transition-colors hover:border-[#6D8DFF] dark:border-white/20"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-[#F4F5F7]">
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#9298A5]">
                        <span className="capitalize">{task.priority}</span>
                        {overdue && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-red-600 dark:text-red-400">
                              Overdue
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Quick Notes */}
        <section className="border-t border-slate-200 pt-5 dark:border-white/[0.08]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-500 dark:text-[#9298A5]">
              Quick Notes
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#3B62F6] transition-colors hover:text-[#2F54E8] dark:text-[#6D8DFF] dark:hover:text-[#8CA8FF]"
            >
              <span>Open notes</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <form onSubmit={handleQuickNoteSubmit} className="mb-3 flex gap-1.5">
            <input
              type="text"
              value={quickNoteText}
              onChange={(e) => setQuickNoteText(e.target.value)}
              placeholder="Capture a quick note..."
              className="min-h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-[#6D8DFF]/60"
            />
            <button
              type="submit"
              disabled={!quickNoteText.trim()}
              aria-label="Save quick note"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:border-[#3B62F6] hover:text-[#3B62F6] disabled:opacity-35 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#F4F5F7] dark:hover:border-[#6D8DFF]/50 dark:hover:text-[#6D8DFF]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>

          {quickNotes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#636A79]">
              Saved notes appear here for quick recall.
            </p>
          ) : (
            <ul className="space-y-1">
              {quickNotes.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => onOpenNote(note.id)}
                    className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-200/60 dark:hover:bg-white/[0.04]"
                  >
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#636A79]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-[#F4F5F7]">
                        {note.title || 'Untitled Note'}
                      </p>
                      <p className="truncate font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#7D8390]">
                        {note.category} · {formatRelativeTime(note.updatedAt)}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Conversations */}
        <section className="border-t border-slate-200 pt-5 dark:border-white/[0.08]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-500 dark:text-[#9298A5]">
              Recent Threads
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#3B62F6] transition-colors hover:text-[#2F54E8] dark:text-[#6D8DFF] dark:hover:text-[#8CA8FF]"
            >
              <span>History</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {recentChats.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#6B7280]">
              Start a conversation with NEXA to see it here.
            </p>
          ) : (
            <ul className="space-y-1">
              {recentChats.map((conv) => (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => onOpenConversation(conv.id)}
                    className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-200/60 dark:hover:bg-white/[0.04]"
                  >
                    <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#6B7280]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-[#F4F5F7]">
                        {conv.title}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#7D8390]">
                        {conv.messages.length} msgs · {formatRelativeTime(conv.updatedAt)}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Assistant Activity */}
        <section className="border-t border-slate-200 pt-5 dark:border-white/[0.08]">
          <h3 className="mb-3 text-xs font-medium text-slate-500 dark:text-[#9298A5]">
            Activity Log
          </h3>
          {recentActivities.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#6B7280]">
              Workspace activity will be recorded here.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {recentActivities.map((act) => (
                <li key={act.id} className="flex items-start gap-2 text-xs">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#6B7280]" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-slate-700 dark:text-[#CBD5E1]">
                      {act.label}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500 dark:text-[#6B7280]">
                      {formatRelativeTime(act.timestamp)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );

  return (
    <>
      {desktopOpen && (
        <aside className="hidden w-[300px] shrink-0 border-l border-slate-200 xl:block dark:border-white/[0.08]">
          {renderPanelBody(onCloseDesktop)}
        </aside>
      )}

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex justify-end xl:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 h-full w-80 max-w-[90vw] border-l border-slate-200 shadow-2xl dark:border-white/[0.08]"
          >
            {renderPanelBody(onCloseMobile)}
          </motion.aside>
        </div>
      )}
    </>
  );
}
