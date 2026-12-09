import type { UserSettings, WorkspaceState } from '../types/workspace';

const STORAGE_KEY = 'nexa_workspace_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  userName: 'Alex',
  userRole: 'Product & Engineering',
  theme: 'dark',
  responseStyle: 'balanced',
  autoTitleChats: true,
  showContextPanel: true,
};

export function createDefaultState(): WorkspaceState {
  return {
    conversations: [],
    activeConversationId: null,
    notes: [],
    tasks: [],
    activities: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export interface WorkspaceRepository {
  load(): WorkspaceState;
  save(state: WorkspaceState): void;
  clearAll(): WorkspaceState;
}

class LocalStorageWorkspaceRepository implements WorkspaceRepository {
  load(): WorkspaceState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return createDefaultState();
      }
      const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
      return {
        conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
        activeConversationId:
          typeof parsed.activeConversationId === 'string' ? parsed.activeConversationId : null,
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        activities: Array.isArray(parsed.activities) ? parsed.activities : [],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings || {}),
        },
      };
    } catch {
      return createDefaultState();
    }
  }

  save(state: WorkspaceState): void {
    try {
      // Strip transient previewUrl or excessively large base64 attachments if near quota
      const serializable: WorkspaceState = {
        ...state,
        conversations: state.conversations.map((conv) => ({
          ...conv,
          messages: conv.messages.map((msg) => ({
            ...msg,
            attachments: msg.attachments?.map((att) => ({
              id: att.id,
              name: att.name,
              mimeType: att.mimeType,
              size: att.size,
              // Keep textContent small and omit large binary base64 from persistent storage to avoid 5MB quota overflow
              textContent: att.textContent ? att.textContent.slice(0, 12000) : undefined,
            })),
          })),
        })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Fail gracefully if storage quota is full
    }
  }

  clearAll(): WorkspaceState {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return createDefaultState();
  }
}

export const workspaceRepository: WorkspaceRepository = new LocalStorageWorkspaceRepository();

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getLocalTodayString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isTaskOverdue(dueDate: string, completed: boolean): boolean {
  if (!dueDate || completed) return false;
  return dueDate < getLocalTodayString();
}

export function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSeconds = Math.floor((Date.now() - ts) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(isoDate).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function deriveConversationTitle(firstPrompt: string): string {
  const cleaned = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 44).trim()}…`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

