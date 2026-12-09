import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckSquare,
  CornerDownLeft,
  FileText,
  HelpCircle,
  History,
  LayoutGrid,
  MessageSquare,
  Moon,
  PanelRight,
  PenLine,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  Conversation,
  SmartNote,
  WorkspaceSection,
  WorkspaceTask,
} from '../types/workspace';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof LayoutGrid;
  shortcut?: string;
  keywords: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  conversations: Conversation[];
  notes: SmartNote[];
  tasks: WorkspaceTask[];
  onNavigate: (section: WorkspaceSection) => void;
  onNewChat: () => void;
  onAskNexa: (prompt: string) => void;
  onOpenConversation: (conversationId: string) => void;
  onOpenNote: (noteId: string) => void;
  onCreateNote: () => void;
  onToggleTask: (taskId: string) => void;
  onToggleTheme: () => void;
  onToggleInspector: () => void;
  onOpenHelp: () => void;
}

export function CommandPalette({
  open,
  onClose,
  theme,
  conversations,
  notes,
  tasks,
  onNavigate,
  onNewChat,
  onAskNexa,
  onOpenConversation,
  onOpenNote,
  onCreateNote,
  onToggleTask,
  onToggleTheme,
  onToggleInspector,
  onOpenHelp,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      const timer = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim();
    const qLower = q.toLowerCase();

    const baseActions: CommandItem[] = [
      {
        id: 'act-new-chat',
        group: 'Actions',
        label: 'New Conversation',
        hint: 'Start a fresh AI thread',
        icon: Plus,
        keywords: 'new chat conversation thread start ask',
        onSelect: () => {
          onNewChat();
          onClose();
        },
      },
      {
        id: 'act-new-note',
        group: 'Actions',
        label: 'Create Smart Note',
        hint: 'Open a blank note in Smart Notes',
        icon: FileText,
        keywords: 'new note create document draft',
        onSelect: () => {
          onCreateNote();
          onClose();
        },
      },
      {
        id: 'nav-overview',
        group: 'Navigation',
        label: 'Overview',
        hint: 'Workspace command center',
        icon: LayoutGrid,
        keywords: 'overview dashboard home',
        onSelect: () => {
          onNavigate('overview');
          onClose();
        },
      },
      {
        id: 'nav-assistant',
        group: 'Navigation',
        label: 'AI Assistant',
        hint: 'Open active conversation',
        icon: MessageSquare,
        keywords: 'ai assistant chat prompt',
        onSelect: () => {
          onNavigate('assistant');
          onClose();
        },
      },
      {
        id: 'nav-notes',
        group: 'Navigation',
        label: 'Smart Notes',
        hint: `${notes.length} saved notes`,
        icon: FileText,
        keywords: 'notes markdown knowledge',
        onSelect: () => {
          onNavigate('notes');
          onClose();
        },
      },
      {
        id: 'nav-tasks',
        group: 'Navigation',
        label: 'Tasks',
        hint: `${tasks.filter((t) => !t.completed).length} pending`,
        icon: CheckSquare,
        keywords: 'tasks todo priorities checklist',
        onSelect: () => {
          onNavigate('tasks');
          onClose();
        },
      },
      {
        id: 'nav-writing',
        group: 'Navigation',
        label: 'AI Writing',
        hint: 'Emails, rewrites, and summaries',
        icon: PenLine,
        keywords: 'writing email summary grammar rewrite tone',
        onSelect: () => {
          onNavigate('writing');
          onClose();
        },
      },
      {
        id: 'nav-history',
        group: 'Navigation',
        label: 'Conversation History',
        hint: `${conversations.length} threads`,
        icon: History,
        keywords: 'history threads archive past chats',
        onSelect: () => {
          onNavigate('history');
          onClose();
        },
      },
      {
        id: 'nav-settings',
        group: 'Navigation',
        label: 'Settings',
        hint: 'Preferences, theme, and storage',
        icon: Settings,
        keywords: 'settings preferences profile storage',
        onSelect: () => {
          onNavigate('settings');
          onClose();
        },
      },
      {
        id: 'pref-theme',
        group: 'Preferences',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Obsidian Dark Mode',
        icon: theme === 'dark' ? Sun : Moon,
        keywords: 'theme dark light appearance mode',
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'pref-inspector',
        group: 'Preferences',
        label: 'Toggle Context Inspector',
        icon: PanelRight,
        keywords: 'inspector context panel sidebar right',
        onSelect: () => {
          onToggleInspector();
          onClose();
        },
      },
      {
        id: 'pref-help',
        group: 'Preferences',
        label: 'Keyboard Shortcuts & Guide',
        icon: HelpCircle,
        keywords: 'help shortcuts guide documentation',
        onSelect: () => {
          onClose();
          onOpenHelp();
        },
      },
    ];

    const convItems: CommandItem[] = [...conversations]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, qLower ? 8 : 3)
      .map((conv) => ({
        id: `conv-${conv.id}`,
        group: 'Conversations',
        label: conv.title || 'Untitled Thread',
        hint: `${conv.messages.length} msgs`,
        icon: MessageSquare,
        keywords: `${conv.title} ${conv.messages.map((m) => m.content).join(' ')}`,
        onSelect: () => {
          onOpenConversation(conv.id);
          onClose();
        },
      }));

    const noteItems: CommandItem[] = [...notes]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, qLower ? 8 : 3)
      .map((note) => ({
        id: `note-${note.id}`,
        group: 'Notes',
        label: note.title || 'Untitled Note',
        hint: note.category,
        icon: FileText,
        keywords: `${note.title} ${note.content} ${note.category} ${note.tags.join(' ')}`,
        onSelect: () => {
          onOpenNote(note.id);
          onClose();
        },
      }));

    const taskItems: CommandItem[] = [...tasks]
      .filter((t) => !t.completed)
      .slice(0, qLower ? 6 : 2)
      .map((task) => ({
        id: `task-${task.id}`,
        group: 'Pending Tasks',
        label: `Complete: ${task.title}`,
        hint: task.dueDate || task.priority,
        icon: CheckSquare,
        keywords: `${task.title} ${task.description} ${task.category} task`,
        onSelect: () => {
          onToggleTask(task.id);
          onClose();
        },
      }));

    const combined = [...baseActions, ...convItems, ...noteItems, ...taskItems];
    const filtered = qLower
      ? combined.filter(
          (item) =>
            item.label.toLowerCase().includes(qLower) ||
            (item.hint?.toLowerCase().includes(qLower) ?? false) ||
            item.keywords.toLowerCase().includes(qLower)
        )
      : combined;

    if (q) {
      filtered.unshift({
        id: 'ask-nexa-direct',
        group: 'NEXA AI',
        label: `Ask NEXA: "${q}"`,
        hint: 'Run in AI Assistant',
        icon: Sparkles,
        keywords: qLower,
        onSelect: () => {
          onAskNexa(q);
          onClose();
        },
      });
    }

    return filtered;
  }, [
    query,
    theme,
    conversations,
    notes,
    tasks,
    onNewChat,
    onCreateNote,
    onNavigate,
    onOpenConversation,
    onOpenNote,
    onToggleTask,
    onToggleTheme,
    onToggleInspector,
    onOpenHelp,
    onAskNexa,
    onClose,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          items.length === 0 ? 0 : (prev + 1) % items.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          items.length === 0 ? 0 : (prev - 1 + items.length) % items.length
        );
      } else if (e.key === 'Enter' && items[selectedIndex]) {
        e.preventDefault();
        items[selectedIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, items, selectedIndex, onClose]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(
      `[data-index="${selectedIndex}"]`
    ) as HTMLElement | null;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const grouped = useMemo(() => {
    const groups: Array<{ name: string; items: Array<CommandItem & { flatIndex: number }> }> = [];
    const byName = new Map<string, Array<CommandItem & { flatIndex: number }>>();
    items.forEach((item, flatIndex) => {
      const list = byName.get(item.group) || [];
      list.push({ ...item, flatIndex });
      if (!byName.has(item.group)) {
        byName.set(item.group, list);
        groups.push({ name: item.group, items: list });
      }
    });
    return groups;
  }, [items]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#121419]"
          >
            {/* Search Header */}
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/[0.08]">
              <Search className="h-4 w-4 shrink-0 text-slate-400 dark:text-[#9298A5]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command, search workspace, or ask NEXA..."
                aria-label="Command palette search"
                className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280]"
              />
              <kbd className="hidden rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#9298A5]">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div ref={listRef} className="max-h-[54vh] overflow-y-auto p-2">
              {grouped.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-[#9298A5]">
                  No matching commands or workspace items.
                </div>
              ) : (
                grouped.map((group) => (
                  <div key={group.name} className="mb-2 last:mb-0">
                    <div className="px-2.5 py-1.5 text-[11px] font-medium text-slate-400 dark:text-[#6B7280]">
                      {group.name}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isSelected = item.flatIndex === selectedIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-index={item.flatIndex}
                            onMouseEnter={() => setSelectedIndex(item.flatIndex)}
                            onClick={item.onSelect}
                            className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                              isSelected
                                ? 'bg-slate-100 text-slate-900 dark:bg-[#191C23] dark:text-[#F4F5F7]'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-[#CBD5E1] dark:hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Icon
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  isSelected
                                    ? 'text-[#3B62F6] dark:text-[#6D8DFF]'
                                    : 'text-slate-400 dark:text-[#7D8390]'
                                }`}
                              />
                              <span className="truncate font-medium">{item.label}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {item.hint && (
                                <span className="hidden max-w-[160px] truncate text-[11px] text-slate-400 sm:inline dark:text-[#6B7280]">
                                  {item.hint}
                                </span>
                              )}
                              {isSelected && (
                                <ArrowRight className="h-3 w-3 text-[#3B62F6] dark:text-[#6D8DFF]" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Hints */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-400 dark:border-white/[0.06] dark:bg-[#0D0E11] dark:text-[#6B7280]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[10px] dark:border-white/[0.08] dark:bg-[#121419]">
                    ↑↓
                  </kbd>
                  <span>Navigate</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[10px] dark:border-white/[0.08] dark:bg-[#121419]">
                    <CornerDownLeft className="inline h-2.5 w-2.5" />
                  </kbd>
                  <span>Run</span>
                </span>
              </div>
              <span className="font-mono text-[10px]">NEXA Command</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
