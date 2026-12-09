import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation } from '../types/workspace';
import { formatRelativeTime } from '../services/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface ConversationHistoryViewProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onOpenConversation: (conversationId: string) => void;
  onRenameConversation: (conversationId: string, newTitle: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onNewChat: () => void;
}

export function ConversationHistoryView({
  conversations,
  activeConversationId,
  onOpenConversation,
  onRenameConversation,
  onDeleteConversation,
  onNewChat,
}: ConversationHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...conversations]
      .filter((conv) => {
        if (!q) return true;
        return (
          conv.title.toLowerCase().includes(q) ||
          conv.messages.some((m) => m.content.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [conversations, searchQuery]);

  const startRename = (conv: Conversation) => {
    setRenamingId(conv.id);
    setRenameText(conv.title);
  };

  const submitRename = (convId: string) => {
    const trimmed = renameText.trim();
    if (trimmed) {
      onRenameConversation(convId, trimmed);
    }
    setRenamingId(null);
    setRenameText('');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
            Conversation History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#9298A5]">
            Search, rename, and resume any saved session with NEXA.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#3B62F6] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2F54E8] whitespace-nowrap shrink-0 dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Thread</span>
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-[#6B7280]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search conversation titles or message content..."
          aria-label="Search conversations"
          className="min-h-10 w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-[#6D8DFF]/60"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#121419]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <MessageSquare className="mx-auto h-7 w-7 text-slate-300 dark:text-[#555B66]" />
            <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
              {conversations.length === 0
                ? 'No saved conversations'
                : 'No matching conversations'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#9298A5]">
              {conversations.length === 0
                ? 'Start a thread in AI Assistant and it will appear here automatically.'
                : 'Try searching with another keyword.'}
            </p>
            {conversations.length === 0 && (
              <button
                type="button"
                onClick={onNewChat}
                className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#3B62F6] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#2F54E8] dark:bg-[#6D8DFF] dark:text-[#08090B]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Start First Thread</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {filtered.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isRenaming = renamingId === conv.id;
              const previewMsg =
                conv.messages[conv.messages.length - 1]?.content || 'No messages yet';

              return (
                <li
                  key={conv.id}
                  className="group flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-[#191C23]"
                >
                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          submitRename(conv.id);
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setRenamingId(null);
                              setRenameText('');
                            }
                          }}
                          className="min-h-8 flex-1 rounded-md border border-[#3B62F6] bg-white px-2.5 text-sm text-slate-900 focus:outline-none dark:border-[#6D8DFF] dark:bg-[#08090B] dark:text-[#F4F5F7]"
                        />
                        <button
                          type="submit"
                          aria-label="Confirm rename"
                          className="flex h-8 w-8 items-center justify-center rounded-md bg-[#3B62F6] text-white dark:bg-[#6D8DFF] dark:text-[#08090B]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          aria-label="Cancel rename"
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-white/[0.08] dark:text-[#9298A5] dark:hover:bg-[#121419]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conv.id)}
                        className="block w-full text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate font-display text-sm font-medium text-slate-900 transition-colors group-hover:text-[#3B62F6] dark:text-[#F4F5F7] dark:group-hover:text-[#6D8DFF]">
                            {conv.title}
                          </span>
                          {isActive && (
                            <span className="text-xs font-medium text-[#3B62F6] dark:text-[#6D8DFF]">
                              · Active
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-[#9298A5]">
                          {previewMsg}
                        </p>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400 dark:text-[#6B7280]">
                          {conv.messages.length} messages · {formatRelativeTime(conv.updatedAt)}
                        </p>
                      </button>
                    )}
                  </div>

                  {!isRenaming && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conv.id)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#CBD5E1] dark:hover:border-white/[0.15] dark:hover:text-[#F4F5F7]"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startRename(conv)}
                        aria-label={`Rename "${conv.title}"`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:text-[#9298A5] dark:hover:bg-[#121419] dark:hover:text-[#F4F5F7]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(conv.id)}
                        aria-label={`Delete "${conv.title}"`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-[#9298A5] dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete conversation?"
        description="This permanently deletes the selected conversation and all of its messages."
        confirmLabel="Delete Conversation"
        onConfirm={() => {
          if (deleteId) onDeleteConversation(deleteId);
          setDeleteId(null);
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
