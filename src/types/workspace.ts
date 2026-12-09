export type WorkspaceSection =
  | 'overview'
  | 'assistant'
  | 'tasks'
  | 'notes'
  | 'writing'
  | 'history'
  | 'settings';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskViewFilter = 'all' | 'today' | 'upcoming' | 'completed';

export interface MessageAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataBase64?: string;
  textContent?: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  createdAt: string;
  attachments?: MessageAttachment[];
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface SmartNote {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceTask {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD or ''
  category: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export type WritingMode =
  | 'email'
  | 'assignment'
  | 'summary'
  | 'rewrite'
  | 'grammar'
  | 'tone'
  | 'social'
  | 'project'
  | 'explain';

export type WritingTone =
  | 'Professional'
  | 'Casual'
  | 'Academic'
  | 'Friendly'
  | 'Concise';

export interface ActivityEvent {
  id: string;
  label: string;
  section: WorkspaceSection;
  timestamp: string;
}

export interface UserSettings {
  userName: string;
  userRole: string;
  theme: 'dark' | 'light';
  responseStyle: 'balanced' | 'concise' | 'detailed';
  autoTitleChats: boolean;
  showContextPanel: boolean;
}

export interface WorkspaceState {
  conversations: Conversation[];
  activeConversationId: string | null;
  notes: SmartNote[];
  tasks: WorkspaceTask[];
  activities: ActivityEvent[];
  settings: UserSettings;
}
