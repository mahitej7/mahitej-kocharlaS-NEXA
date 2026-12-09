import type { ChatMessage, WritingMode, WritingTone } from '../types/workspace';

interface StreamCallbacks {
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
  signal?: AbortSignal;
}

const CLIENT_TIMEOUT_MS = 50_000;

function formatClientNetworkError(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (
      err.name === 'TypeError' ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('load failed')
    ) {
      return 'Network error: unable to reach NEXA AI server. Check your connection and try again.';
    }
    return err.message || fallback;
  }
  return fallback;
}

async function parseErrorResponse(response: Response): Promise<string> {
  const fallback = `Request failed (${response.status})`;
  try {
    const text = await response.text();
    if (!text) return fallback;
    try {
      const errData = JSON.parse(text) as { error?: string };
      return errData?.error || fallback;
    } catch {
      return fallback;
    }
  } catch {
    return fallback;
  }
}

async function consumeSseStream(response: Response, callbacks: StreamCallbacks) {
  if (!response.ok) {
    callbacks.onError(await parseErrorResponse(response));
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    callbacks.onError('Streaming is unavailable in this browser.');
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let receivedDone = false;

  const processLines = (block: string): 'done' | 'error' | 'continue' => {
    const lines = block.split('\n');
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payloadStr = line.slice(6).trim();
      if (!payloadStr) continue;

      try {
        const payload = JSON.parse(payloadStr) as {
          text?: string;
          done?: boolean;
          error?: string;
        };
        if (payload.error) {
          callbacks.onError(payload.error);
          return 'error';
        }
        if (payload.text) {
          callbacks.onChunk(payload.text);
        }
        if (payload.done) {
          receivedDone = true;
          callbacks.onDone();
          return 'done';
        }
      } catch {
        // Skip malformed JSON line
      }
    }
    return 'continue';
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';

      for (const evt of events) {
        const status = processLines(evt);
        if (status === 'done' || status === 'error') return;
      }
    }

    if (buffer.trim()) {
      const status = processLines(buffer);
      if (status === 'done' || status === 'error') return;
    }

    if (callbacks.signal?.aborted) {
      callbacks.onDone();
      return;
    }

    if (!receivedDone) {
      callbacks.onError('Connection lost while streaming response. Any partial output was saved.');
      return;
    }

    callbacks.onDone();
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' || callbacks.signal?.aborted) {
      callbacks.onDone();
      return;
    }
    callbacks.onError(formatClientNetworkError(err, 'Stream interrupted due to a connection issue.'));
  }
}

export async function streamChatCompletion(
  params: {
    messages: ChatMessage[];
    responseStyle: 'balanced' | 'concise' | 'detailed';
    userName: string;
  },
  callbacks: StreamCallbacks
): Promise<void> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, CLIENT_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (callbacks.signal) {
    if (callbacks.signal.aborted) {
      clearTimeout(timeoutId);
      callbacks.onDone();
      return;
    }
    callbacks.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        messages: params.messages.map((m) => ({
          role: m.role,
          content: m.content,
          attachments: m.attachments?.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            dataBase64: a.dataBase64,
            textContent: a.textContent,
          })),
        })),
        responseStyle: params.responseStyle,
        userName: params.userName,
      }),
    });

    await consumeSseStream(response, {
      ...callbacks,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      callbacks.onError('Request timed out while waiting for NEXA AI. Please try again.');
      return;
    }
    if ((err as Error)?.name === 'AbortError' || callbacks.signal?.aborted) {
      callbacks.onDone();
      return;
    }
    callbacks.onError(
      formatClientNetworkError(err, 'Unable to reach the NEXA AI server.')
    );
  } finally {
    clearTimeout(timeoutId);
    callbacks.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function streamWritingGeneration(
  params: {
    mode: WritingMode;
    tone: WritingTone;
    prompt: string;
    sourceText: string;
  },
  callbacks: StreamCallbacks
): Promise<void> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, CLIENT_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (callbacks.signal) {
    if (callbacks.signal.aborted) {
      clearTimeout(timeoutId);
      callbacks.onDone();
      return;
    }
    callbacks.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch('/api/writing/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(params),
    });

    await consumeSseStream(response, {
      ...callbacks,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      callbacks.onError('Writing generation timed out. Please try again.');
      return;
    }
    if (callbacks.signal?.aborted || (err as Error)?.name === 'AbortError') {
      callbacks.onDone();
      return;
    }
    callbacks.onError(
      formatClientNetworkError(err, 'Unable to reach the AI writing service.')
    );
  } finally {
    clearTimeout(timeoutId);
    callbacks.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function runNoteAiAction(params: {
  action: 'summarize' | 'improve' | 'checklist' | 'title';
  title: string;
  content: string;
}): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/notes/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      throw new Error(await parseErrorResponse(response));
    }

    const data = (await response.json()) as { result?: string; error?: string };
    if (!data.result) {
      throw new Error(data.error || 'AI returned an empty response.');
    }
    return data.result;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw new Error('AI note request timed out. Please try again.');
    }
    throw new Error(formatClientNetworkError(err, 'AI note request failed.'));
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function checkApiHealth(): Promise<{ ok: boolean; configured: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, configured: false };
    return (await res.json()) as { ok: boolean; configured: boolean };
  } catch {
    return { ok: false, configured: false };
  }
}
