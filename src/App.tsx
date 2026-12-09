import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Command, Menu, PanelRightClose, PanelRightOpen } from 'lucide-react';
import type {
  ActivityEvent,
  ChatMessage,
  Conversation,
  MessageAttachment,
  SmartNote,
  UserSettings,
  WorkspaceSection,
  WorkspaceState,
  WorkspaceTask,
  WritingMode,
} from './types/workspace';
import { generateId, workspaceRepository } from './services/storage';
import { Sidebar } from './components/Sidebar';
import { ContextPanel } from './components/ContextPanel';
import { CommandPalette } from './components/CommandPalette';
import { HelpModal } from './components/HelpModal';
import { OverviewDashboard } from './components/OverviewDashboard';
import { AIAssistantView } from './components/AIAssistantView';
import { SmartNotesView } from './components/SmartNotesView';
import { TaskManagerView } from './components/TaskManagerView';
import { AIWritingView } from './components/AIWritingView';
import { ConversationHistoryView } from './components/ConversationHistoryView';
import { SettingsView } from './components/SettingsView';

const SECTION_LABELS: Record<WorkspaceSection, string> = {
  overview: 'Overview',
  assistant: 'AI Assistant',
  tasks: 'My Tasks',
  notes: 'Smart Notes',
  writing: 'AI Writing',
  history: 'History',
  settings: 'Settings',
};

export default function App() {
  const [state, setState] = useState<WorkspaceState>(() => workspaceRepository.load());
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [writingInitialMode, setWritingInitialMode] = useState<WritingMode>('email');
  const [pendingAutoRequest, setPendingAutoRequest] = useState<{
    prompt: string;
    attachments?: MessageAttachment[];
  } | null>(null);
  const [pendingDraftPrompt, setPendingDraftPrompt] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.settings.theme === 'dark');
  }, [state.settings.theme]);

  useEffect(() => {
    workspaceRepository.save(state);
  }, [state]);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const recordActivity = useCallback(
    (label: string, section: WorkspaceSection = activeSection) => {
      const evt: ActivityEvent = {
        id: generateId('act'),
        label,
        section,
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        activities: [evt, ...prev.activities].slice(0, 30),
      }));
    },
    [activeSection]
  );

  const handleNewChat = useCallback(() => {
    setState((prev) => ({ ...prev, activeConversationId: null }));
    setActiveSection('assistant');
    setMobileInspectorOpen(false);
  }, []);

  const handleCreateConversation = useCallback(
    (initialMessages: ChatMessage[], title = 'New Conversation') => {
      const now = new Date().toISOString();
      const newConv: Conversation = {
        id: generateId('conv'),
        title,
        messages: initialMessages,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        conversations: [newConv, ...prev.conversations],
        activeConversationId: newConv.id,
      }));
      return newConv.id;
    },
    []
  );

  const handleUpdateConversation = useCallback(
    (conversationId: string, messages: ChatMessage[], title?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages,
                title: title ?? c.title,
                updatedAt: now,
              }
            : c
        ),
      }));
    },
    []
  );

  const handleClearConversation = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId
          ? { ...c, messages: [], updatedAt: new Date().toISOString() }
          : c
      ),
    }));
  }, []);

  const handleRenameConversation = useCallback(
    (conversationId: string, newTitle: string) => {
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? { ...c, title: newTitle, updatedAt: new Date().toISOString() }
            : c
        ),
      }));
    },
    []
  );

  const handleDeleteConversation = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.filter((c) => c.id !== conversationId),
      activeConversationId:
        prev.activeConversationId === conversationId ? null : prev.activeConversationId,
    }));
  }, []);

  const handleOpenConversation = useCallback((conversationId: string) => {
    setState((prev) => ({ ...prev, activeConversationId: conversationId }));
    setActiveSection('assistant');
    setMobileInspectorOpen(false);
  }, []);

  const handleCreateNote = useCallback(
    (initial?: Partial<Pick<SmartNote, 'title' | 'content' | 'category'>>) => {
      const now = new Date().toISOString();
      const newNote: SmartNote = {
        id: generateId('note'),
        title: initial?.title ?? '',
        content: initial?.content ?? '',
        category: initial?.category ?? 'Work',
        tags: [],
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        notes: [newNote, ...prev.notes],
      }));
      return newNote.id;
    },
    []
  );

  const handleUpdateNote = useCallback((noteId: string, patch: Partial<SmartNote>) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === noteId ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }, []);

  const handleDeleteNote = useCallback((noteId: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== noteId),
    }));
    setSelectedNoteId((current) => (current === noteId ? null : current));
  }, []);

  const handleCreateQuickNote = useCallback(
    (text: string) => {
      const id = handleCreateNote({
        title: text.slice(0, 42),
        content: text,
        category: 'Personal',
      });
      setSelectedNoteId(id);
      recordActivity(`Saved quick note: ${text.slice(0, 32)}`, 'notes');
    },
    [handleCreateNote, recordActivity]
  );

  const handleOpenNote = useCallback((noteId: string) => {
    setSelectedNoteId(noteId);
    setActiveSection('notes');
    setMobileInspectorOpen(false);
  }, []);

  const handleCreateTask = useCallback(
    (taskData: Omit<WorkspaceTask, 'id' | 'createdAt' | 'updatedAt' | 'completed'>) => {
      const now = new Date().toISOString();
      const newTask: WorkspaceTask = {
        ...taskData,
        id: generateId('task'),
        completed: false,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
      recordActivity(`Added task: ${newTask.title}`, 'tasks');
    },
    [recordActivity]
  );

  const handleUpdateTask = useCallback((taskId: string, patch: Partial<WorkspaceTask>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
      ),
    }));
  }, []);

  const handleToggleTask = useCallback((taskId: string) => {
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId);
      const nextCompleted = target ? !target.completed : false;
      const evt: ActivityEvent | null = target
        ? {
            id: generateId('act'),
            label: nextCompleted
              ? `Completed task: ${target.title}`
              : `Reopened task: ${target.title}`,
            section: 'tasks',
            timestamp: new Date().toISOString(),
          }
        : null;

      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, completed: !t.completed, updatedAt: new Date().toISOString() }
            : t
        ),
        activities: evt ? [evt, ...prev.activities].slice(0, 30) : prev.activities,
      };
    });
  }, []);

  const handleDeleteTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleAskNexaFromOverview = useCallback(
    (prompt: string, attachments?: MessageAttachment[]) => {
      setState((prev) => ({ ...prev, activeConversationId: null }));
      setPendingAutoRequest({ prompt, attachments });
      setActiveSection('assistant');
    },
    []
  );

  const handlePrefillAssistant = useCallback((starterPrompt: string) => {
    setState((prev) => ({ ...prev, activeConversationId: null }));
    setPendingDraftPrompt(starterPrompt);
    setActiveSection('assistant');
  }, []);

  const handleOpenWritingMode = useCallback((mode: WritingMode) => {
    setWritingInitialMode(mode);
    setActiveSection('writing');
  }, []);

  const activeConversation =
    state.conversations.find((c) => c.id === state.activeConversationId) || null;
  const pendingTaskCount = state.tasks.filter((t) => !t.completed).length;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F8F9FB] text-slate-900 dark:bg-[#08090B] dark:text-[#F4F5F7]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setMobileInspectorOpen(false);
        }}
        onNewChat={handleNewChat}
        onOpenCommandPalette={() => setCommandOpen(true)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        settings={state.settings}
        onToggleTheme={() =>
          handleUpdateSettings({
            theme: state.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onOpenHelp={() => setHelpOpen(true)}
        pendingTaskCount={pendingTaskCount}
      />

      {/* Central Workspace Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xs sm:px-6 dark:border-white/[0.08] dark:bg-[#08090B]/90">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 lg:hidden dark:text-[#9298A5] dark:hover:bg-[#191C23]"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-xs whitespace-nowrap">
              <span className="font-display font-medium text-slate-400 dark:text-[#6B7280]">
                NEXA
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/15">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 dark:text-[#F4F5F7]">
                {SECTION_LABELS[activeSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#9298A5] dark:hover:border-white/[0.15] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
            >
              <Command className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Command</span>
              <kbd className="hidden font-mono text-[10px] text-slate-400 sm:inline dark:text-[#6B7280]">
                ⌘K
              </kbd>
            </button>

            {/* Desktop Inspector Toggle (xl+) */}
            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  showContextPanel: !state.settings.showContextPanel,
                })
              }
              aria-label={
                state.settings.showContextPanel
                  ? 'Hide context inspector'
                  : 'Show context inspector'
              }
              className="hidden min-h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 xl:inline-flex dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#9298A5] dark:hover:border-white/[0.15] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
            >
              {state.settings.showContextPanel ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              <span>Inspector</span>
            </button>

            {/* Mobile/Tablet Inspector Toggle (<xl) */}
            <button
              type="button"
              onClick={() => setMobileInspectorOpen((v) => !v)}
              aria-label={
                mobileInspectorOpen
                  ? 'Hide context inspector'
                  : 'Show context inspector'
              }
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 xl:hidden dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#9298A5] dark:hover:border-white/[0.15] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
            >
              {mobileInspectorOpen ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Inspector</span>
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              {activeSection === 'overview' && (
                <OverviewDashboard
                  userName={state.settings.userName}
                  conversations={state.conversations}
                  tasks={state.tasks}
                  notes={state.notes}
                  onAskNexa={handleAskNexaFromOverview}
                  onPrefillAssistant={handlePrefillAssistant}
                  onOpenWritingMode={handleOpenWritingMode}
                  onOpenConversation={handleOpenConversation}
                  onOpenNote={handleOpenNote}
                  onToggleTask={handleToggleTask}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'assistant' && (
                <AIAssistantView
                  conversation={activeConversation}
                  settings={state.settings}
                  pendingAutoRequest={pendingAutoRequest}
                  pendingDraftPrompt={pendingDraftPrompt}
                  onConsumePendingPrompts={() => {
                    setPendingAutoRequest(null);
                    setPendingDraftPrompt(null);
                  }}
                  onCreateConversation={handleCreateConversation}
                  onUpdateConversation={handleUpdateConversation}
                  onClearConversation={handleClearConversation}
                  onSaveAsNote={(title, content) => {
                    const id = handleCreateNote({
                      title,
                      content,
                      category: 'Work',
                    });
                    setSelectedNoteId(id);
                    recordActivity(`Saved AI response to note: ${title}`, 'notes');
                  }}
                  onNewChat={handleNewChat}
                  onRecordActivity={(label) => recordActivity(label, 'assistant')}
                />
              )}

              {activeSection === 'tasks' && (
                <TaskManagerView
                  tasks={state.tasks}
                  onCreateTask={handleCreateTask}
                  onUpdateTask={handleUpdateTask}
                  onToggleTask={handleToggleTask}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {activeSection === 'notes' && (
                <SmartNotesView
                  notes={state.notes}
                  selectedNoteId={selectedNoteId}
                  onSelectNote={setSelectedNoteId}
                  onCreateNote={handleCreateNote}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                  onRecordActivity={(label) => recordActivity(label, 'notes')}
                />
              )}

              {activeSection === 'writing' && (
                <AIWritingView
                  initialMode={writingInitialMode}
                  onSaveAsNote={(title, content) => {
                    const id = handleCreateNote({
                      title,
                      content,
                      category: 'Work',
                    });
                    setSelectedNoteId(id);
                    recordActivity(`Saved writing draft as note: ${title}`, 'notes');
                  }}
                  onRecordActivity={(label) => recordActivity(label, 'writing')}
                />
              )}

              {activeSection === 'history' && (
                <ConversationHistoryView
                  conversations={state.conversations}
                  activeConversationId={state.activeConversationId}
                  onOpenConversation={handleOpenConversation}
                  onRenameConversation={handleRenameConversation}
                  onDeleteConversation={handleDeleteConversation}
                  onNewChat={handleNewChat}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  settings={state.settings}
                  conversationCount={state.conversations.length}
                  noteCount={state.notes.length}
                  taskCount={state.tasks.length}
                  onUpdateSettings={handleUpdateSettings}
                  onClearConversations={() =>
                    setState((prev) => ({
                      ...prev,
                      conversations: [],
                      activeConversationId: null,
                    }))
                  }
                  onClearAllData={() => {
                    const fresh = workspaceRepository.clearAll();
                    setState(fresh);
                    setSelectedNoteId(null);
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <ContextPanel
        desktopOpen={state.settings.showContextPanel}
        mobileOpen={mobileInspectorOpen}
        onCloseDesktop={() => handleUpdateSettings({ showContextPanel: false })}
        onCloseMobile={() => setMobileInspectorOpen(false)}
        tasks={state.tasks}
        notes={state.notes}
        conversations={state.conversations}
        activities={state.activities}
        onToggleTask={handleToggleTask}
        onCreateQuickNote={handleCreateQuickNote}
        onOpenNote={handleOpenNote}
        onOpenConversation={handleOpenConversation}
        onNavigate={(sec) => {
          setActiveSection(sec);
          setMobileInspectorOpen(false);
        }}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        theme={state.settings.theme}
        conversations={state.conversations}
        notes={state.notes}
        tasks={state.tasks}
        onNavigate={(sec) => {
          setActiveSection(sec);
          setMobileInspectorOpen(false);
        }}
        onNewChat={handleNewChat}
        onAskNexa={(prompt) => handleAskNexaFromOverview(prompt)}
        onOpenConversation={handleOpenConversation}
        onOpenNote={handleOpenNote}
        onCreateNote={() => {
          const id = handleCreateNote({ category: 'Work' });
          setSelectedNoteId(id);
          setActiveSection('notes');
          setMobileInspectorOpen(false);
          recordActivity('Created note via Command Palette', 'notes');
        }}
        onToggleTask={handleToggleTask}
        onToggleTheme={() =>
          handleUpdateSettings({
            theme: state.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onToggleInspector={() => {
          if (typeof window !== 'undefined' && window.innerWidth >= 1280) {
            handleUpdateSettings({
              showContextPanel: !state.settings.showContextPanel,
            });
          } else {
            setMobileInspectorOpen((v) => !v);
          }
        }}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
