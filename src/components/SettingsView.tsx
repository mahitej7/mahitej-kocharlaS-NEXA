import { useState } from 'react';
import { Moon, Sun, Trash2 } from 'lucide-react';
import type { UserSettings } from '../types/workspace';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  settings: UserSettings;
  conversationCount: number;
  noteCount: number;
  taskCount: number;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onClearConversations: () => void;
  onClearAllData: () => void;
}

export function SettingsView({
  settings,
  conversationCount,
  noteCount,
  taskCount,
  onUpdateSettings,
  onClearConversations,
  onClearAllData,
}: SettingsViewProps) {
  const [confirmMode, setConfirmMode] = useState<'history' | 'all' | null>(null);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
      <div className="border-b border-slate-200 pb-6 dark:border-white/[0.08]">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#9298A5]">
          Configure your profile, workspace theme, assistant behavior, and local storage.
        </p>
      </div>

      {/* Profile */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-white/[0.08] dark:bg-[#121419]">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
          Profile
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-user-name"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9298A5]"
            >
              Display Name
            </label>
            <input
              id="settings-user-name"
              type="text"
              value={settings.userName}
              onChange={(e) => onUpdateSettings({ userName: e.target.value })}
              placeholder="Your name"
              className="min-h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7] dark:focus:border-[#6D8DFF]"
            />
          </div>

          <div>
            <label
              htmlFor="settings-user-role"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9298A5]"
            >
              Role or Focus
            </label>
            <input
              id="settings-user-role"
              type="text"
              value={settings.userRole}
              onChange={(e) => onUpdateSettings({ userRole: e.target.value })}
              placeholder="e.g., Software Engineer"
              className="min-h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7] dark:focus:border-[#6D8DFF]"
            />
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-white/[0.08] dark:bg-[#121419]">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
          Appearance
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-[#9298A5]">
          Switch between the obsidian dark environment and clean daylight mode.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: 'dark' })}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
              settings.theme === 'dark'
                ? 'border-[#3B62F6]/50 bg-[#3B62F6]/10 dark:border-[#6D8DFF]/50 dark:bg-[#6D8DFF]/10'
                : 'border-slate-200 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#191C23]/40 dark:hover:bg-[#191C23]'
            }`}
          >
            <Moon className="h-4 w-4 text-[#3B62F6] dark:text-[#6D8DFF]" />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-[#F4F5F7]">
                Obsidian Dark
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#9298A5]">
                Near-black charcoal &amp; graphite
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: 'light' })}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
              settings.theme === 'light'
                ? 'border-[#3B62F6]/50 bg-[#3B62F6]/10 dark:border-[#6D8DFF]/50 dark:bg-[#6D8DFF]/10'
                : 'border-slate-200 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#191C23]/40 dark:hover:bg-[#191C23]'
            }`}
          >
            <Sun className="h-4 w-4 text-[#3B62F6] dark:text-[#6D8DFF]" />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-[#F4F5F7]">
                Daylight
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#9298A5]">
                High-clarity light surface
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Assistant Preferences */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-white/[0.08] dark:bg-[#121419]">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
          Assistant Preferences
        </h2>

        <div className="mt-4 space-y-5">
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
              Response Style
            </label>
            <div className="flex flex-wrap gap-2">
              {(['balanced', 'concise', 'detailed'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onUpdateSettings({ responseStyle: style })}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    settings.responseStyle === style
                      ? 'border-[#3B62F6] bg-[#3B62F6] text-white dark:border-[#6D8DFF] dark:bg-[#6D8DFF] dark:text-[#08090B]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#191C23]/60 dark:text-[#CBD5E1] dark:hover:bg-[#191C23]'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F4F5F7]">
                Auto-title new threads
              </p>
              <p className="text-xs text-slate-500 dark:text-[#9298A5]">
                Derive a concise title from your first prompt automatically.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoTitleChats}
              onChange={(e) =>
                onUpdateSettings({ autoTitleChats: e.target.checked })
              }
              className="h-4 w-4 accent-[#6D8DFF]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F4F5F7]">
                Show Context Inspector
              </p>
              <p className="text-xs text-slate-500 dark:text-[#9298A5]">
                Keep focus tasks, quick notes, and activity docked alongside your workspace.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.showContextPanel}
              onChange={(e) =>
                onUpdateSettings({ showContextPanel: e.target.checked })
              }
              className="h-4 w-4 accent-[#6D8DFF]"
            />
          </label>
        </div>
      </section>

      {/* Local Data Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-white/[0.08] dark:bg-[#121419]">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
          Local Storage
        </h2>
        <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-[#6B7280]">
          {conversationCount} conversations · {noteCount} notes · {taskCount} tasks
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={conversationCount === 0}
            onClick={() => setConfirmMode('history')}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#CBD5E1] dark:hover:border-white/[0.15]"
          >
            <Trash2 className="h-3.5 w-3.5 text-red-500" />
            <span>Clear Conversation History</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmMode('all')}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-500/15 whitespace-nowrap shrink-0 dark:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Reset All Local Data</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmMode === 'history'}
        title="Clear all conversation history?"
        description="This permanently deletes all saved AI Assistant conversations. Your notes, tasks, and profile settings will remain intact."
        confirmLabel="Clear History"
        onConfirm={() => {
          onClearConversations();
          setConfirmMode(null);
        }}
        onCancel={() => setConfirmMode(null)}
      />

      <ConfirmDialog
        open={confirmMode === 'all'}
        title="Reset all local application data?"
        description="This permanently deletes all conversations, notes, tasks, activity logs, and restores default settings."
        confirmLabel="Reset Workspace"
        onConfirm={() => {
          onClearAllData();
          setConfirmMode(null);
        }}
        onCancel={() => setConfirmMode(null)}
      />
    </div>
  );
}
