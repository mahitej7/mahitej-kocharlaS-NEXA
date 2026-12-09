import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  BookmarkPlus,
  Check,
  Copy,
  File as FileIcon,
  Image as ImageIcon,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  Conversation,
  MessageAttachment,
  UserSettings,
} from '../types/workspace';
import { streamChatCompletion } from '../services/geminiClient';
import {
  copyTextToClipboard,
  deriveConversationTitle,
  generateId,
} from '../services/storage';
import { MarkdownRenderer } from './MarkdownRenderer';
import { VoiceInputButton } from './VoiceInputButton';
import { ConfirmDialog } from './ConfirmDialog';
import { NexaLogo } from './NexaLogo';
import {
  NexaIntelligenceIndicator,
  type NexaIntelligenceState,
} from './NexaIntelligenceIndicator';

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

interface AIAssistantViewProps {
  conversation: Conversation | null;
  settings: UserSettings;
  pendingAutoRequest: { prompt: string; attachments?: MessageAttachment[] } | null;
  pendingDraftPrompt: string | null;
  onConsumePendingPrompts: () => void;
  onCreateConversation: (initialMessages: ChatMessage[], title?: string) => string;
  onUpdateConversation: (conversationId: string, messages: ChatMessage[], title?: string) => void;
  onClearConversation: (conversationId: string) => void;
  onSaveAsNote?: (title: string, content: string) => void;
  onNewChat: () => void;
  onRecordActivity: (label: string) => void;
}

export function AIAssistantView({
  conversation,
  settings,
  pendingAutoRequest,
  pendingDraftPrompt,
  onConsumePendingPrompts,
  onCreateConversation,
  onUpdateConversation,
  onClearConversation,
  onSaveAsNote,
  onNewChat,
  onRecordActivity,
}: AIAssistantViewProps) {
  const [input, setInput] = useState('');
  const [interimVoice, setInterimVoice] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedMsgId, setSavedMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const streamingConvIdRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);
  const attachmentsRef = useRef<MessageAttachment[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
      for (const att of attachmentsRef.current) {
        if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
      }
    };
  }, []);

  useEffect(() => {
    // Abort active stream if user switches to a different thread
    if (
      streamingConvIdRef.current &&
      conversation?.id !== streamingConvIdRef.current
    ) {
      abortRef.current?.abort();
      abortRef.current = null;
      streamingConvIdRef.current = null;
      setIsStreaming(false);
      setStreamingContent('');
    }
    setEditingMsgId(null);
    setEditingText('');
    setErrorMsg(null);
  }, [conversation?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation?.messages.length, streamingContent, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input, interimVoice]);

  useEffect(() => {
    if (pendingAutoRequest) {
      const { prompt, attachments: pendingAtts } = pendingAutoRequest;
      onConsumePendingPrompts();
      void sendPrompt(prompt, pendingAtts || []);
    } else if (pendingDraftPrompt) {
      setInput(pendingDraftPrompt);
      onConsumePendingPrompts();
      setTimeout(() => textareaRef.current?.focus(), 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAutoRequest, pendingDraftPrompt]);

  const runStreamingTurn = async (
    convId: string,
    historyUpToUser: ChatMessage[],
    updatedTitle?: string
  ) => {
    setErrorMsg(null);
    setIsStreaming(true);
    setStreamingContent('');

    const controller = new AbortController();
    abortRef.current = controller;
    streamingConvIdRef.current = convId;

    let accumulated = '';
    let hadError = false;

    await streamChatCompletion(
      {
        messages: historyUpToUser,
        responseStyle: settings.responseStyle,
        userName: settings.userName,
      },
      {
        signal: controller.signal,
        onChunk: (chunk) => {
          if (!isMountedRef.current || abortRef.current !== controller) return;
          accumulated += chunk;
          setStreamingContent(accumulated);
        },
        onError: (err) => {
          hadError = true;
          if (abortRef.current === controller) {
            abortRef.current = null;
            streamingConvIdRef.current = null;
          }
          if (isMountedRef.current) {
            setErrorMsg(err);
            setIsStreaming(false);
            setStreamingContent('');
          }
          if (accumulated.trim()) {
            const partialMsg: ChatMessage = {
              id: generateId('msg'),
              role: 'model',
              content: accumulated,
              createdAt: new Date().toISOString(),
            };
            onUpdateConversation(convId, [...historyUpToUser, partialMsg], updatedTitle);
          }
        },
        onDone: () => {
          if (hadError) return;
          if (abortRef.current === controller) {
            abortRef.current = null;
            streamingConvIdRef.current = null;
          }
          if (isMountedRef.current) {
            setIsStreaming(false);
            setStreamingContent('');
          }
          if (accumulated.trim()) {
            const modelMsg: ChatMessage = {
              id: generateId('msg'),
              role: 'model',
              content: accumulated,
              createdAt: new Date().toISOString(),
            };
            onUpdateConversation(convId, [...historyUpToUser, modelMsg], updatedTitle);
          }
        },
      }
    );
  };

  const sendPrompt = async (text: string, attached: MessageAttachment[]) => {
    if (isStreaming) return;
    const trimmed = text.trim();
    if (!trimmed && attached.length === 0) return;

    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      attachments: attached.length > 0 ? attached : undefined,
    };

    let targetConvId = conversation?.id;
    let nextMessages: ChatMessage[];
    let titleUpdate: string | undefined;

    if (!targetConvId || !conversation) {
      const autoTitle = settings.autoTitleChats
        ? deriveConversationTitle(trimmed || attached[0]?.name || 'New Conversation')
        : 'New Conversation';
      nextMessages = [userMsg];
      targetConvId = onCreateConversation(nextMessages, autoTitle);
      streamingConvIdRef.current = targetConvId;
      titleUpdate = autoTitle;
      onRecordActivity(`Started chat: ${autoTitle}`);
    } else {
      nextMessages = [...conversation.messages, userMsg];
      if (
        conversation.messages.length === 0 &&
        settings.autoTitleChats &&
        (conversation.title === 'New Conversation' || !conversation.title)
      ) {
        titleUpdate = deriveConversationTitle(trimmed || attached[0]?.name || 'New Conversation');
      }
      onUpdateConversation(targetConvId, nextMessages, titleUpdate);
      onRecordActivity(`Asked NEXA: ${deriveConversationTitle(trimmed || 'Attachment')}`);
    }

    for (const att of attached) {
      if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
    }

    await runStreamingTurn(targetConvId, nextMessages, titleUpdate);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming) return;
    const combined = `${input}${interimVoice ? (input ? ' ' : '') + interimVoice : ''}`.trim();
    if (!combined && attachments.length === 0) return;

    const currentAttachments = [...attachments];
    setInput('');
    setInterimVoice('');
    setAttachments([]);
    await sendPrompt(combined, currentAttachments);
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
  };

  const handleRegenerate = async (upToModelIndex?: number) => {
    if (!conversation || isStreaming) return;
    const msgs = conversation.messages;
    if (msgs.length === 0) return;

    let sliceEnd = msgs.length;
    if (typeof upToModelIndex === 'number') {
      sliceEnd = upToModelIndex;
    } else if (msgs[msgs.length - 1]?.role === 'model') {
      sliceEnd = msgs.length - 1;
    }

    const historyUpToUser = msgs.slice(0, sliceEnd);
    if (historyUpToUser.length === 0) return;

    onUpdateConversation(conversation.id, historyUpToUser);
    await runStreamingTurn(conversation.id, historyUpToUser);
  };

  const handleSaveEdit = async (msgId: string) => {
    if (!conversation || isStreaming) return;
    const trimmed = editingText.trim();
    if (!trimmed) return;

    const idx = conversation.messages.findIndex((m) => m.id === msgId);
    if (idx === -1) return;

    const editedMsg: ChatMessage = {
      ...conversation.messages[idx],
      content: trimmed,
    };
    const truncatedHistory = [...conversation.messages.slice(0, idx), editedMsg];
    setEditingMsgId(null);
    setEditingText('');
    onUpdateConversation(conversation.id, truncatedHistory);
    await runStreamingTurn(conversation.id, truncatedHistory);
  };

  const handleCopyMessage = async (id: string, content: string) => {
    const ok = await copyTextToClipboard(content);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleSaveNoteFromMsg = (id: string, content: string) => {
    if (!onSaveAsNote || !content.trim()) return;
    const baseTitle =
      conversation?.title && conversation.title !== 'New Conversation'
        ? conversation.title
        : deriveConversationTitle(content);
    onSaveAsNote(baseTitle || 'NEXA Insight', content);
    setSavedMsgId(id);
    setTimeout(() => setSavedMsgId((curr) => (curr === id ? null : curr)), 1800);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setErrorMsg(null);
    const added: MessageAttachment[] = [];
    let runningBytes = attachments.reduce((sum, item) => sum + item.size, 0);

    for (const file of files.slice(0, 4 - attachments.length)) {
      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg(`"${file.name}" exceeds the 5 MB attachment limit.`);
        continue;
      }
      if (runningBytes + file.size > MAX_TOTAL_ATTACHMENT_BYTES) {
        setErrorMsg(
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
          setErrorMsg(
            `Unsupported file type for "${file.name}". Supported: PNG, JPEG, WEBP, PDF, TXT, MD, JSON, CSV.`
          );
        }
      } catch {
        setErrorMsg(`Could not read "${file.name}". Please try another file.`);
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 4));
    }
  };

  const handleVoiceUpdate = (finalText: string, interimText: string) => {
    if (finalText) {
      setInput((prev) => {
        const separator = prev && !prev.endsWith(' ') ? ' ' : '';
        return `${prev}${separator}${finalText.trim()}`;
      });
    }
    setInterimVoice(interimText);
  };

  const messages = conversation?.messages || [];

  const intelligenceState: NexaIntelligenceState = isStreaming
    ? streamingContent
      ? 'responding'
      : 'processing'
    : isListening
    ? 'listening'
    : 'idle';

  const starterSuggestions = [
    'Explain how React Server Components differ from client components',
    'Help me structure a study plan for system design interviews',
    'Draft a concise weekly engineering update for my team',
    'Write a TypeScript debounce utility with clean types and edge-case handling',
  ];

  return (
    <div className="flex h-full flex-col bg-[#F8F9FB] dark:bg-[#08090B]">
      {/* Minimal Thread Toolbar */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white/85 px-4 py-2.5 backdrop-blur-xs sm:px-6 dark:border-white/[0.08] dark:bg-[#08090B]/90">
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="truncate font-display text-xs font-semibold text-slate-800 dark:text-[#F4F5F7]">
            {conversation?.title || 'New Thread'}
          </h2>
          <span className="hidden font-mono text-[11px] tabular-nums text-slate-400 sm:inline dark:text-[#6B7280]">
            {messages.length} {messages.length === 1 ? 'turn' : 'turns'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="mr-1 border-r border-slate-200 pr-2.5 dark:border-white/[0.08]">
            <NexaIntelligenceIndicator state={intelligenceState} />
          </div>

          {conversation && messages.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={isStreaming}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#9298A5] dark:hover:border-white/[0.14] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isStreaming) handleStopStreaming();
              onNewChat();
            }}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors hover:border-[#3B62F6]/40 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#F4F5F7] dark:hover:border-[#6D8DFF]/45"
          >
            <Plus className="h-3.5 w-3.5 text-[#3B62F6] dark:text-[#6D8DFF]" />
            <span>New Thread</span>
          </button>
        </div>
      </div>

      {/* Spacious Editorial Message Canvas */}
      <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-8">
          {messages.length === 0 && !isStreaming ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="py-10"
            >
              <div className="flex items-center gap-3.5">
                <NexaLogo className="h-8 w-8" />
                <div>
                  <h3 className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
                    NEXA Intelligence
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#9298A5]">
                    Context-aware reasoning, engineering assistance, and document synthesis.
                  </p>
                </div>
              </div>

              <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#121419]">
                <div className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-medium text-slate-500 dark:border-white/[0.08] dark:text-[#9298A5]">
                  Suggested Prompts
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {starterSuggestions.map((prompt) => (
                    <li key={prompt}>
                      <button
                        type="button"
                        onClick={() => void sendPrompt(prompt, [])}
                        className="group flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50 dark:text-[#CBD5E1] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
                      >
                        <span>{prompt}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#6D8DFF]" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isEditing = editingMsgId === msg.id;

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {isUser ? (
                    /* Minimal Architectural User Prompt Frame */
                    <div className="max-w-[90%] rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs sm:max-w-[78%] dark:border-white/[0.08] dark:bg-[#191C23]">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {msg.attachments.map((att) => {
                            const thumbSrc =
                              att.mimeType.startsWith('image/') && att.dataBase64
                                ? `data:${att.mimeType};base64,${att.dataBase64}`
                                : null;
                            return (
                              <div
                                key={att.id}
                                className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#CBD5E1]"
                              >
                                {thumbSrc ? (
                                  <img
                                    src={thumbSrc}
                                    alt={att.name}
                                    className="h-3.5 w-3.5 rounded-xs object-cover"
                                  />
                                ) : att.mimeType.startsWith('image/') ? (
                                  <ImageIcon className="h-3 w-3 text-[#3B62F6] dark:text-[#6D8DFF]" />
                                ) : (
                                  <FileIcon className="h-3 w-3 text-[#3B62F6] dark:text-[#6D8DFF]" />
                                )}
                                <span className="max-w-[160px] truncate">{att.name}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {isEditing ? (
                        <div className="min-w-[260px] space-y-2.5 sm:min-w-[380px]">
                          <textarea
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setEditingMsgId(null);
                                setEditingText('');
                              }
                            }}
                            rows={3}
                            className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.12] dark:bg-[#121419] dark:text-[#F4F5F7] dark:focus:border-[#6D8DFF]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(null);
                                setEditingText('');
                              }}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:text-[#9298A5] dark:hover:bg-[#121419] dark:hover:text-[#F4F5F7]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSaveEdit(msg.id)}
                              className="rounded-md bg-[#3B62F6] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#2F54E8] dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
                            >
                              Save &amp; Run
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-900 dark:text-[#F4F5F7]">
                          {msg.content}
                        </p>
                      )}
                    </div>
                  ) : (
                    /* Unboxed Editorial AI Response on Canvas */
                    <div className="w-full border-b border-slate-200/70 pb-6 dark:border-white/[0.06]">
                      <div className="mb-2.5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <NexaLogo className="h-4 w-4" />
                          <span className="font-display text-xs font-semibold tracking-wide text-slate-800 dark:text-[#F4F5F7]">
                            NEXA
                          </span>
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-[#6B7280]">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <MarkdownRenderer content={msg.content} />
                    </div>
                  )}

                  {/* Hover-revealed Refined Message Controls */}
                  {!isEditing && (
                    <div className="mt-1.5 flex items-center gap-1 opacity-85 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      {isUser ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsgId(msg.id);
                            setEditingText(msg.content);
                          }}
                          disabled={isStreaming}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 disabled:opacity-40 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRegenerate(idx)}
                            disabled={isStreaming}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 disabled:opacity-40 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Regenerate</span>
                          </button>
                          {onSaveAsNote && (
                            <button
                              type="button"
                              onClick={() => handleSaveNoteFromMsg(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
                            >
                              {savedMsgId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-500" />
                                  <span>Saved</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="h-3 w-3" />
                                  <span>Save Note</span>
                                </>
                              )}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })
          )}

          {/* Active Streaming State */}
          {isStreaming && (
            <div className="w-full pb-4">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <NexaLogo className="h-4 w-4" />
                  <span className="font-display text-xs font-semibold tracking-wide text-[#3B62F6] dark:text-[#6D8DFF]">
                    NEXA
                  </span>
                </div>
                <NexaIntelligenceIndicator state={intelligenceState} />
              </div>

              {streamingContent ? (
                <MarkdownRenderer content={streamingContent} />
              ) : (
                <div className="space-y-3 py-2">
                  <div className="relative h-0.5 w-48 overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]">
                    <div className="nexa-loading-bar absolute inset-y-0 w-1/2 rounded-full bg-[#3B62F6] dark:bg-[#6D8DFF]" />
                  </div>
                  <p className="text-xs text-slate-400 dark:text-[#6B7280]">
                    Synthesizing response...
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-xs text-red-700 dark:text-red-300"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <span>{errorMsg}</span>
              </div>
              {conversation && conversation.messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleRegenerate()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:bg-[#191C23] dark:text-red-300 dark:hover:bg-[#20242D]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Floating-Feel Architectural Input Composer */}
      <div className="bg-linear-to-t from-[#F8F9FB] via-[#F8F9FB] to-transparent px-4 pt-2 pb-4 sm:px-6 dark:from-[#08090B] dark:via-[#08090B] dark:to-transparent">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          {attachments.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#CBD5E1]"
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
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {interimVoice && (
            <div className="mb-2 rounded-lg border border-[#6D8DFF]/25 bg-[#6D8DFF]/5 px-3 py-1.5 text-xs text-[#3B62F6] dark:text-[#8CA8FF]">
              Listening: {interimVoice}
            </div>
          )}

          <div className="flex items-end gap-2 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-[0_8px_28px_-12px_rgba(15,23,42,0.12)] transition-all focus-within:border-[#3B62F6]/60 focus-within:shadow-[0_0_0_1px_rgba(59,98,246,0.16),0_12px_32px_-12px_rgba(59,98,246,0.18)] dark:border-white/[0.1] dark:bg-[#121419] dark:shadow-[0_14px_38px_-14px_rgba(0,0,0,0.85)] dark:focus-within:border-[#6D8DFF]/55 dark:focus-within:shadow-[0_0_0_1px_rgba(109,141,255,0.22),0_16px_42px_-14px_rgba(0,0,0,0.9)]">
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
              disabled={isStreaming || attachments.length >= 4}
              title="Attach image, PDF, or text file (max 5 MB)"
              aria-label="Attach file"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 disabled:opacity-40 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#9298A5] dark:hover:border-white/[0.15] dark:hover:text-[#F4F5F7]"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <VoiceInputButton
              onTranscriptUpdate={handleVoiceUpdate}
              onListeningChange={setIsListening}
              onError={(msg) => setErrorMsg(msg)}
              disabled={isStreaming}
            />

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={1}
              placeholder="Message NEXA... (Enter to send, Shift+Enter for new line)"
              aria-label="Message NEXA AI"
              className="max-h-44 min-h-9 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280]"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStopStreaming}
                aria-label="Stop generating"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:border-white/[0.12] dark:bg-[#191C23] dark:text-[#F4F5F7] dark:hover:bg-[#222630]"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && !interimVoice.trim() && attachments.length === 0}
                aria-label="Send message"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3B62F6] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#2F54E8] disabled:opacity-35 whitespace-nowrap shrink-0 dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
              >
                <span>Send</span>
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear thread messages?"
        description="This removes all messages in the current conversation. This action cannot be undone."
        confirmLabel="Clear Messages"
        onConfirm={() => {
          if (conversation) {
            onClearConversation(conversation.id);
          }
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
