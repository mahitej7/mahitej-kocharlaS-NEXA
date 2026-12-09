import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlignLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Code2,
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  MessageSquare,
  Paperclip,
  PenLine,
  Send,
  X,
} from 'lucide-react';
import type {
  Conversation,
  MessageAttachment,
  SmartNote,
  WorkspaceSection,
  WorkspaceTask,
  WritingMode,
} from '../types/workspace';
import {
  formatRelativeTime,
  generateId,
  getLocalTodayString,
  getTimeGreeting,
  isTaskOverdue,
} from '../services/storage';
import { VoiceInputButton } from './VoiceInputButton';
import { NexaIntelligenceIndicator } from './NexaIntelligenceIndicator';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENT_BYTES = 12 * 1024 * 1024;
const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'csv',
  'ts',
  'tsx',
  'js',
  'py',
  'html',
  'css',
]);

interface OverviewDashboardProps {
  userName: string;
  conversations: Conversation[];
  tasks: WorkspaceTask[];
  notes: SmartNote[];
  onAskNexa: (prompt: string, attachments?: MessageAttachment[]) => void;
  onPrefillAssistant: (starterPrompt: string) => void;
  onOpenWritingMode: (mode: WritingMode) => void;
  onOpenConversation: (conversationId: string) => void;
  onOpenNote: (noteId: string) => void;
  onToggleTask: (taskId: string) => void;
  onNavigate: (section: WorkspaceSection) => void;
}

export function OverviewDashboard({
  userName,
  conversations,
  tasks,
  notes,
  onAskNexa,
  onPrefillAssistant,
  onOpenWritingMode,
  onOpenConversation,
  onOpenNote,
  onToggleTask,
  onNavigate,
}: OverviewDashboardProps) {
  const [heroPrompt, setHeroPrompt] = useState('');
  const [interimVoice, setInterimVoice] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const attachmentsRef = useRef<MessageAttachment[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  useEffect(() => {
    return () => {
      for (const att of attachmentsRef.current) {
        if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
      }
    };
  }, []);

  const pendingTasks = tasks.filter((t) => !t.completed);
  const completedTasks = tasks.filter((t) => t.completed);

  const recentConversations = [...conversations]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  const priorityTasks = [...pendingTasks]
    .sort((a, b) => {
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .slice(0, 5);

  const recentNotes = [...notes]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  const formattedDate = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const formattedTime = now.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const handleHeroSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const combined = `${heroPrompt}${interimVoice ? (heroPrompt ? ' ' : '') + interimVoice : ''}`.trim();
    if (!combined && attachments.length === 0) return;
    const queued = attachments.map((att) => {
      if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
      return { ...att, previewUrl: undefined };
    });
    setHeroPrompt('');
    setInterimVoice('');
    setAttachments([]);
    setCommandError(null);
    onAskNexa(combined, queued);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setCommandError(null);
    const added: MessageAttachment[] = [];
    let runningBytes = attachments.reduce((sum, item) => sum + item.size, 0);

    for (const file of files.slice(0, 4 - attachments.length)) {
      if (file.size > MAX_FILE_BYTES) {
        setCommandError(`"${file.name}" exceeds the 5 MB attachment limit.`);
        continue;
      }
      if (runningBytes + file.size > MAX_TOTAL_ATTACHMENT_BYTES) {
        setCommandError(
          `Adding "${file.name}" exceeds the 12 MB combined attachment limit per message.`
        );
        continue;
      }

      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const normalizedBinaryMime =
        file.type === 'image/png' || ext === 'png'
          ? 'image/png'
          : file.type === 'image/jpeg' ||
            file.type === 'image/jpg' ||
            ext === 'jpg' ||
            ext === 'jpeg'
          ? 'image/jpeg'
          : file.type === 'image/webp' || ext === 'webp'
          ? 'image/webp'
          : file.type === 'application/pdf' || ext === 'pdf'
          ? 'application/pdf'
          : null;

      const isText =
        file.type.startsWith('text/') ||
        file.type === 'application/json' ||
        TEXT_EXTENSIONS.has(ext);

      try {
        if (normalizedBinaryMime) {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result || '');
              const idx = result.indexOf(',');
              resolve(idx >= 0 ? result.slice(idx + 1) : result);
            };
            reader.onerror = () => reject(new Error('Failed to read file.'));
            reader.readAsDataURL(file);
          });
          added.push({
            id: generateId('att'),
            name: file.name,
            mimeType: normalizedBinaryMime,
            size: file.size,
            dataBase64: base64,
            previewUrl: normalizedBinaryMime.startsWith('image/')
              ? URL.createObjectURL(file)
              : undefined,
          });
          runningBytes += file.size;
        } else if (isText) {
          const textContent = await file.text();
          added.push({
            id: generateId('att'),
            name: file.name,
            mimeType:
              file.type === 'application/json' || ext === 'json'
                ? 'application/json'
                : ext === 'csv'
                ? 'text/csv'
                : ext === 'md' || ext === 'markdown'
                ? 'text/markdown'
                : 'text/plain',
            size: file.size,
            textContent,
          });
          runningBytes += file.size;
        } else {
          setCommandError(
            `Unsupported file type for "${file.name}". Supported: PNG, JPEG, WEBP, PDF, TXT, MD, JSON, CSV.`
          );
        }
      } catch {
        setCommandError(`Could not read "${file.name}". Please try another file.`);
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 4));
    }
  };

  const handlePlanMyDay = () => {
    const today = getLocalTodayString();
    const activeList = pendingTasks.slice(0, 10);
    if (activeList.length === 0) {
      onPrefillAssistant(
        `Help me plan a productive day for ${today}. Ask me about my top 3 priorities and available focus blocks.`
      );
      return;
    }
    const taskLines = activeList
      .map(
        (t) =>
          `- ${t.title} (${t.priority} priority${t.dueDate ? `, due ${t.dueDate}` : ''})`
      )
      .join('\n');
    onAskNexa(
      `Help me plan my day (${today}) around these pending tasks from my workspace:\n${taskLines}\n\nSuggest a realistic time-blocked schedule and which task I should tackle first.`
    );
  };

  const quickActions: Array<{
    title: string;
    description: string;
    icon: typeof BookOpen;
    onClick: () => void;
  }> = [
    {
      title: 'Explain a concept',
      description: 'Deconstruct complex systems clearly.',
      icon: BookOpen,
      onClick: () =>
        onPrefillAssistant('Explain this concept clearly with a practical example: '),
    },
    {
      title: 'Summarize text',
      description: 'Condense notes or articles into key points.',
      icon: AlignLeft,
      onClick: () => onOpenWritingMode('summary'),
    },
    {
      title: 'Write something',
      description: 'Compose emails, memos, or documents.',
      icon: PenLine,
      onClick: () => onOpenWritingMode('email'),
    },
    {
      title: 'Brainstorm ideas',
      description: 'Explore product angles and solutions.',
      icon: Lightbulb,
      onClick: () =>
        onPrefillAssistant('Help me brainstorm 5 strong ideas for: '),
    },
    {
      title: 'Plan my day',
      description: 'Schedule your real pending priorities.',
      icon: Calendar,
      onClick: handlePlanMyDay,
    },
    {
      title: 'Help me code',
      description: 'Architect, debug, or review implementation.',
      icon: Code2,
      onClick: () =>
        onPrefillAssistant('Help me design and implement this code cleanly: '),
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-10">
      {/* Editorial Greeting & Subtle Workspace Telemetry */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-xl">
            <p className="font-mono text-xs tabular-nums tracking-wide text-slate-500 dark:text-[#9298A5]">
              {formattedDate} · {formattedTime}
            </p>
            <h1
              className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-[#F4F5F7]"
              style={{ textWrap: 'balance' }}
            >
              {getTimeGreeting()}.
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 sm:text-base dark:text-[#9298A5]">
              Your intelligence workspace is ready{userName ? `, ${userName}` : ''}.
            </p>
          </div>

          {/* Unboxed Inline Workspace Telemetry Strip */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-[#9298A5]">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="transition-colors hover:text-slate-900 dark:hover:text-[#F4F5F7]"
            >
              <span className="font-mono font-medium tabular-nums text-slate-800 dark:text-[#F4F5F7]">
                {conversations.length}
              </span>{' '}
              chats
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-white/15">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="transition-colors hover:text-slate-900 dark:hover:text-[#F4F5F7]"
            >
              <span className="font-mono font-medium tabular-nums text-slate-800 dark:text-[#F4F5F7]">
                {pendingTasks.length}
              </span>{' '}
              pending
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-white/15">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="transition-colors hover:text-slate-900 dark:hover:text-[#F4F5F7]"
            >
              <span className="font-mono font-medium tabular-nums text-slate-800 dark:text-[#F4F5F7]">
                {completedTasks.length}
              </span>{' '}
              done
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-white/15">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="transition-colors hover:text-slate-900 dark:hover:text-[#F4F5F7]"
            >
              <span className="font-mono font-medium tabular-nums text-slate-800 dark:text-[#F4F5F7]">
                {notes.length}
              </span>{' '}
              notes
            </button>
          </div>
        </div>

        {/* Visual Centerpiece: AI Command Interface */}
        <motion.form
          onSubmit={handleHeroSubmit}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-slate-200 bg-white shadow-sm transition-all focus-within:border-[#3B62F6]/60 focus-within:shadow-[0_0_0_1px_rgba(59,98,246,0.16),0_18px_45px_-24px_rgba(59,98,246,0.22)] dark:border-white/[0.1] dark:bg-[#121419] dark:shadow-[0_18px_42px_-26px_rgba(0,0,0,0.9)] dark:focus-within:border-[#6D8DFF]/55 dark:focus-within:shadow-[0_0_0_1px_rgba(109,141,255,0.22),0_20px_50px_-24px_rgba(109,141,255,0.18)]"
        >
          <div className="p-4 pb-3">
            <textarea
              rows={2}
              value={heroPrompt}
              onChange={(e) => setHeroPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleHeroSubmit();
                }
              }}
              placeholder="Ask NEXA anything, analyze a file, or start a workflow..."
              aria-label="Ask NEXA anything"
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-[15px] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280]"
            />

            {attachments.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#CBD5E1]"
                  >
                    {att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="h-4 w-4 rounded object-cover"
                      />
                    ) : (
                      <FileIcon className="h-3.5 w-3.5 text-[#3B62F6] dark:text-[#6D8DFF]" />
                    )}
                    <span className="max-w-[160px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
                        setAttachments((prev) => prev.filter((item) => item.id !== att.id));
                      }}
                      aria-label={`Remove ${att.name}`}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-[#F4F5F7]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {interimVoice && (
              <p className="mt-2 text-xs text-[#3B62F6] dark:text-[#6D8DFF]">
                Listening: {interimVoice}
              </p>
            )}

            {commandError && (
              <div
                role="alert"
                className="mt-2 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{commandError}</span>
              </div>
            )}
          </div>

          {/* Command Surface Bottom Action Bar */}
          <div className="flex items-center justify-between border-t border-slate-100 px-3.5 py-2.5 dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md,.json,.csv,.ts,.tsx,.js,.py,.html,.css"
                onChange={handleFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={attachments.length >= 4}
                title="Attach file or image (max 5 MB)"
                aria-label="Attach file"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 disabled:opacity-40 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#9298A5] dark:hover:border-white/[0.15] dark:hover:text-[#F4F5F7]"
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <VoiceInputButton
                onTranscriptUpdate={(finalText, interimText) => {
                  if (finalText) {
                    setHeroPrompt((prev) => {
                      const sep = prev && !prev.endsWith(' ') ? ' ' : '';
                      return `${prev}${sep}${finalText.trim()}`;
                    });
                  }
                  setInterimVoice(interimText);
                }}
                onListeningChange={setIsListening}
                onError={(msg) => setCommandError(msg)}
              />

              <div className="hidden pl-1.5 sm:block">
                <NexaIntelligenceIndicator state={isListening ? 'listening' : 'idle'} />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-[11px] text-slate-400 sm:inline dark:text-[#6B7280]">
                Enter to send
              </span>
              <button
                type="submit"
                disabled={
                  !heroPrompt.trim() && !interimVoice.trim() && attachments.length === 0
                }
                className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#3B62F6] px-3.5 py-1.5 text-xs font-medium text-white transition-all hover:bg-[#2F54E8] disabled:opacity-35 whitespace-nowrap shrink-0 dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
              >
                <span>Run</span>
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.form>
      </section>

      {/* Structured Architectural Workspace Below */}
      <section className="grid grid-cols-1 gap-8 border-t border-slate-200 pt-8 lg:grid-cols-12 dark:border-white/[0.08]">
        {/* Left Column: Quick Actions & Recent Conversations */}
        <div className="space-y-8 lg:col-span-7">
          {/* Quick Actions Matrix */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xs font-semibold tracking-wide text-slate-500 dark:text-[#9298A5]">
                Quick Actions
              </h2>
            </div>
            <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-2 dark:border-white/[0.08] dark:bg-[#121419]">
              {quickActions.map((action, idx) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.title}
                    type="button"
                    onClick={action.onClick}
                    className={`group flex items-start gap-3 border-slate-200 p-4 text-left transition-colors hover:bg-slate-50 dark:border-white/[0.08] dark:hover:bg-[#191C23] ${
                      idx % 2 === 0 ? 'sm:border-r' : ''
                    } ${idx < 4 ? 'border-b' : idx === 4 ? 'border-b sm:border-b-0' : ''}`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-[#3B62F6] dark:text-[#6B7280] dark:group-hover:text-[#6D8DFF]" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 dark:text-[#F4F5F7]">
                          {action.title}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#6D8DFF]" />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-[#9298A5]">
                        {action.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Conversations */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xs font-semibold tracking-wide text-slate-500 dark:text-[#9298A5]">
                Recent Conversations
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-medium text-[#3B62F6] transition-colors hover:text-[#2F54E8] dark:text-[#6D8DFF] dark:hover:text-[#8CA8FF]"
              >
                View all
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#121419]">
              {recentConversations.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <MessageSquare className="mx-auto h-5 w-5 text-slate-300 dark:text-[#555B66]" />
                  <p className="mt-2 text-xs text-slate-500 dark:text-[#9298A5]">
                    No conversations yet. Ask NEXA above to start your first thread.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {recentConversations.map((conv) => (
                    <li key={conv.id}>
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conv.id)}
                        className="group flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#191C23]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800 transition-colors group-hover:text-[#3B62F6] dark:text-[#F4F5F7] dark:group-hover:text-[#6D8DFF]">
                            {conv.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#6B7280]">
                            {conv.messages.length} messages · {formatRelativeTime(conv.updatedAt)}
                          </p>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#6D8DFF]" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Today's Priorities & Recent Notes */}
        <div className="space-y-8 lg:col-span-5">
          {/* Today's Priorities */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xs font-semibold tracking-wide text-slate-500 dark:text-[#9298A5]">
                Today&apos;s Priorities
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-medium text-[#3B62F6] transition-colors hover:text-[#2F54E8] dark:text-[#6D8DFF] dark:hover:text-[#8CA8FF]"
              >
                Manage
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#121419]">
              {priorityTasks.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <Calendar className="mx-auto h-5 w-5 text-slate-300 dark:text-[#555B66]" />
                  <p className="mt-2 text-xs text-slate-500 dark:text-[#9298A5]">
                    No pending tasks.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="mt-2.5 text-xs font-medium text-[#3B62F6] hover:underline dark:text-[#6D8DFF]"
                  >
                    Add a priority
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {priorityTasks.map((task) => {
                    const overdue = isTaskOverdue(task.dueDate, task.completed);
                    return (
                      <li
                        key={task.id}
                        className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-[#191C23]"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleTask(task.id)}
                          aria-label={`Complete task "${task.title}"`}
                          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 text-transparent transition-colors hover:border-[#6D8DFF] dark:border-white/20"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800 dark:text-[#F4F5F7]">
                            {task.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#6B7280]">
                            <span className="capitalize">{task.priority}</span>
                            {task.dueDate && ` · ${task.dueDate}`}
                            {overdue && (
                              <span className="ml-1.5 font-sans font-medium text-red-600 dark:text-red-400">
                                · Overdue
                              </span>
                            )}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Recent Notes */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xs font-semibold tracking-wide text-slate-500 dark:text-[#9298A5]">
                Recent Notes
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="text-xs font-medium text-[#3B62F6] transition-colors hover:text-[#2F54E8] dark:text-[#6D8DFF] dark:hover:text-[#8CA8FF]"
              >
                Open notes
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#121419]">
              {recentNotes.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <FileText className="mx-auto h-5 w-5 text-slate-300 dark:text-[#555B66]" />
                  <p className="mt-2 text-xs text-slate-500 dark:text-[#9298A5]">
                    No saved notes yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('notes')}
                    className="mt-2.5 text-xs font-medium text-[#3B62F6] hover:underline dark:text-[#6D8DFF]"
                  >
                    Create first note
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {recentNotes.map((note) => (
                    <li key={note.id}>
                      <button
                        type="button"
                        onClick={() => onOpenNote(note.id)}
                        className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#191C23]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800 transition-colors group-hover:text-[#3B62F6] dark:text-[#F4F5F7] dark:group-hover:text-[#6D8DFF]">
                            {note.title || 'Untitled Note'}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#6B7280]">
                            {note.category} · {formatRelativeTime(note.updatedAt)}
                          </p>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#6D8DFF]" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
