import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutGrid,
  MessageSquare,
  CheckSquare,
  FileText,
  PenLine,
  History,
  Settings,
  HelpCircle,
  Sun,
  Moon,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import type { UserSettings, WorkspaceSection } from '../types/workspace';
import { NexaLogo } from './NexaLogo';

interface SidebarProps {
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  onNewChat: () => void;
  onOpenCommandPalette: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  settings: UserSettings;
  onToggleTheme: () => void;
  onOpenHelp: () => void;
  pendingTaskCount: number;
}

const NAV_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquare },
  { id: 'tasks', label: 'My Tasks', icon: CheckSquare },
  { id: 'notes', label: 'Smart Notes', icon: FileText },
  { id: 'writing', label: 'AI Writing', icon: PenLine },
  { id: 'history', label: 'History', icon: History },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  onNewChat,
  onOpenCommandPalette,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  settings,
  onToggleTheme,
  onOpenHelp,
  pendingTaskCount,
}: SidebarProps) {
  const [avatarError, setAvatarError] = useState(false);

  const initials =
    settings.userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'NX';

  const handleNav = (section: WorkspaceSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-[#F4F5F8] dark:bg-[#0D0E11]">
        <div>
          {/* Brand Row */}
          <div
            className={`flex h-14 items-center border-b border-slate-200 px-3.5 dark:border-white/[0.08] ${
              isCompact ? 'justify-center px-2' : 'justify-between'
            }`}
          >
            {!isCompact && (
              <button
                type="button"
                onClick={() => handleNav('overview')}
                className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
              >
                <NexaLogo className="h-6 w-6 shrink-0" />
                <span className="font-display text-sm font-semibold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
                  NEXA
                </span>
              </button>
            )}

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* New Conversation + Command Trigger */}
          <div className="space-y-1.5 px-3 pt-3 pb-2">
            <div className={`flex items-center gap-1.5 ${isCompact ? 'flex-col' : ''}`}>
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onCloseMobile();
                }}
                title="New Conversation"
                className={`group flex min-h-9 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 shadow-2xs transition-all hover:border-[#3B62F6]/45 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#F4F5F7] dark:hover:border-[#6D8DFF]/45 dark:hover:bg-[#191C23] ${
                  isCompact ? 'w-full justify-center px-0' : ''
                }`}
              >
                <Plus className="h-3.5 w-3.5 shrink-0 text-[#3B62F6] dark:text-[#6D8DFF]" />
                {!isCompact && <span>New Chat</span>}
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenCommandPalette();
                  onCloseMobile();
                }}
                title="Command Palette (Cmd/Ctrl + K)"
                aria-label="Open command palette"
                className={`flex h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#9298A5] dark:hover:border-white/[0.16] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7] ${
                  isCompact ? 'w-full' : 'px-2.5'
                }`}
              >
                <Search className="h-3.5 w-3.5 shrink-0" />
                {!isCompact && (
                  <kbd className="font-mono text-[10px] tracking-tight text-slate-400 dark:text-[#6B7280]">
                    ⌘K
                  </kbd>
                )}
              </button>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Workspace navigation" className="space-y-0.5 px-2.5 py-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  title={isCompact ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    isCompact ? 'justify-center px-0' : 'justify-between'
                  } ${
                    isActive
                      ? 'text-slate-900 dark:text-[#F4F5F7]'
                      : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-[#9298A5] dark:hover:bg-white/[0.04] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={isMobileDrawer ? 'mobileNavActive' : 'desktopNavActive'}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-lg border border-slate-200/80 bg-white shadow-2xs dark:border-white/[0.08] dark:bg-[#191C23]"
                    />
                  )}
                  <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? 'text-[#3B62F6] dark:text-[#6D8DFF]'
                          : 'text-slate-500 dark:text-[#7D8390]'
                      }`}
                    />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCompact && item.id === 'tasks' && pendingTaskCount > 0 && (
                    <span className="relative z-10 font-mono text-[11px] tabular-nums text-slate-400 dark:text-[#6B7280]">
                      {pendingTaskCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility & Profile */}
        <div className="border-t border-slate-200 px-2.5 py-3 dark:border-white/[0.08]">
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={onToggleTheme}
              title={
                settings.theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'
              }
              className={`flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-200/50 hover:text-slate-900 whitespace-nowrap dark:text-[#9298A5] dark:hover:bg-white/[0.04] dark:hover:text-[#F4F5F7] ${
                isCompact ? 'justify-center px-0' : ''
              }`}
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 shrink-0 text-[#7D8390]" />
              ) : (
                <Moon className="h-4 w-4 shrink-0 text-slate-500" />
              )}
              {!isCompact && (
                <span>{settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('settings')}
              title={isCompact ? 'Settings' : undefined}
              aria-current={activeSection === 'settings' ? 'page' : undefined}
              className={`relative flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                isCompact ? 'justify-center px-0' : ''
              } ${
                activeSection === 'settings'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80 dark:bg-[#191C23] dark:text-[#F4F5F7] dark:ring-white/[0.08]'
                  : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-[#9298A5] dark:hover:bg-white/[0.04] dark:hover:text-[#F4F5F7]'
              }`}
            >
              <Settings
                className={`h-4 w-4 shrink-0 ${
                  activeSection === 'settings'
                    ? 'text-[#3B62F6] dark:text-[#6D8DFF]'
                    : 'text-slate-500 dark:text-[#7D8390]'
                }`}
              />
              {!isCompact && <span>Settings</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenHelp();
                onCloseMobile();
              }}
              title={isCompact ? 'Help and Support' : undefined}
              className={`flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-200/50 hover:text-slate-900 whitespace-nowrap dark:text-[#9298A5] dark:hover:bg-white/[0.04] dark:hover:text-[#F4F5F7] ${
                isCompact ? 'justify-center px-0' : ''
              }`}
            >
              <HelpCircle className="h-4 w-4 shrink-0 text-slate-500 dark:text-[#7D8390]" />
              {!isCompact && <span>Help &amp; Shortcuts</span>}
            </button>
          </div>

          {/* Profile Row */}
          <button
            type="button"
            onClick={() => handleNav('settings')}
            className={`mt-3 flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2 text-left transition-colors hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#121419] dark:hover:border-white/[0.15] ${
              isCompact ? 'justify-center p-1.5' : ''
            }`}
            title={`${settings.userName} — Profile & Settings`}
          >
            {!avatarError ? (
              <img
                src="/src/assets/images/avatar_workspace_user_1796842213137.jpg"
                alt={`${settings.userName} profile avatar`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-7 w-7 shrink-0 rounded-md object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#191C23] text-[11px] font-semibold text-[#F4F5F7]">
                {initials}
              </div>
            )}
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-slate-900 dark:text-[#F4F5F7]">
                  {settings.userName || 'Workspace User'}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-[#9298A5]">
                  {settings.userRole || 'Personal Workspace'}
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200 transition-[width] duration-200 ease-out lg:block dark:border-white/[0.08] ${
          collapsed ? 'w-16' : 'w-[238px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile slide-out drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 h-full w-68 max-w-[85vw] border-r border-slate-200 shadow-2xl dark:border-white/[0.08]"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
