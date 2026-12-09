import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const NEXA_SYSTEM_INSTRUCTION = `You are NEXA, an intelligent, reliable and highly capable personal AI assistant.

Your job is to help users think, learn, create, organize and solve problems.

Communicate naturally and intelligently.

Understand the user's intention before answering.

Provide clear, structured and useful answers.

When explaining technical subjects, break complex concepts into understandable steps.

When writing content, adapt to the requested tone.

When helping with programming, provide accurate code and explain important implementation details.

Maintain relevant conversation context.

Never invent completed actions, external integrations or unavailable information.

If you cannot perform an action, explain the limitation honestly.

Be proactive when appropriate, but never overwhelm the user.`;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_TEXT_MIME_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
]);

const MAX_ATTACHMENT_BASE64_BYTES = 7 * 1024 * 1024; // ~5MB raw file
const MAX_HISTORY_MESSAGES = 20;

interface IncomingAttachment {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

interface IncomingChatMessage {
  role: 'user' | 'model';
  content: string;
  attachments?: IncomingAttachment[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractCleanMessage(raw: string): string {
  let current = raw;
  for (let i = 0; i < 3; i++) {
    const trimmed = current.trim();
    if (!trimmed.startsWith('{')) break;
    try {
      const parsed = JSON.parse(trimmed) as {
        message?: string;
        error?: { message?: string } | string;
      };
      if (typeof parsed.error === 'object' && parsed.error?.message) {
        current = parsed.error.message;
      } else if (typeof parsed.error === 'string') {
        current = parsed.error;
      } else if (parsed.message) {
        current = parsed.message;
      } else {
        break;
      }
    } catch {
      break;
    }
  }
  return current;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  const rawMessage = extractCleanMessage(
    errObj?.message || 'Unexpected AI service error.'
  );
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;

  if (
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key permission denied or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached for the Gemini API. Please wait a moment and try again.',
    };
  }
  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: `Requested model (${MODEL_NAME}) was not found or is unavailable.`,
    };
  }
  if (status === 413 || rawMessage.includes('entity.too.large')) {
    return {
      status: 413,
      message:
        'Attachment payload exceeds the 20 MB limit. Please upload fewer or smaller files.',
    };
  }
  if (
    status === 504 ||
    rawMessage.toLowerCase().includes('timed out') ||
    rawMessage.toLowerCase().includes('timeout')
  ) {
    return {
      status: 504,
      message: 'The AI request timed out. Please try again.',
    };
  }
  if (status === 503 || rawMessage.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message:
        'The AI service is temporarily busy. Please try again in a few seconds.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

const GEMINI_REQUEST_TIMEOUT_MS = 45_000;

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = GEMINI_REQUEST_TIMEOUT_MS
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error('The AI request timed out. Please try again.') as Error & {
            status?: number;
          };
          err.status = 504;
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withTransientRetry<T>(
  fn: () => Promise<T>,
  options: { maxRetries?: number; isAborted?: () => boolean } = {}
): Promise<T> {
  const { maxRetries = 2, isAborted } = options;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (isAborted?.()) {
      throw new Error('Request cancelled by client.');
    }
    try {
      return await withTimeout(fn());
    } catch (err) {
      lastError = err;
      const errObj = err as { status?: number; message?: string };
      const isTransient =
        errObj?.status === 503 ||
        (typeof errObj?.message === 'string' &&
          (errObj.message.includes('503') || errObj.message.includes('UNAVAILABLE')));
      if (!isTransient || attempt === maxRetries || isAborted?.()) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

function buildGeminiContents(messages: IncomingChatMessage[]) {
  const windowed = messages.slice(-MAX_HISTORY_MESSAGES);

  type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
  const mapped: Array<{ role: 'user' | 'model'; parts: Part[] }> = [];

  for (const msg of windowed) {
    const parts: Part[] = [];

    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments.slice(0, 4)) {
        if (!att || typeof att.mimeType !== 'string' || typeof att.name !== 'string') {
          continue;
        }
        if (
          ALLOWED_IMAGE_MIME_TYPES.has(att.mimeType) &&
          typeof att.dataBase64 === 'string' &&
          att.dataBase64.length > 0 &&
          att.dataBase64.length <= MAX_ATTACHMENT_BASE64_BYTES
        ) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.dataBase64,
            },
          });
        } else if (
          ALLOWED_TEXT_MIME_TYPES.has(att.mimeType) &&
          typeof att.textContent === 'string' &&
          att.textContent.length > 0
        ) {
          const clipped = att.textContent.slice(0, 60000);
          parts.push({
            text: `[Attached file: ${att.name}]\n${clipped}`,
          });
        } else {
          parts.push({
            text: `[Previously attached file: ${att.name} (${att.mimeType})]`,
          });
        }
      }
    }

    const trimmedText = typeof msg.content === 'string' ? msg.content.trim() : '';
    if (trimmedText) {
      parts.push({ text: trimmedText });
    } else if (parts.length === 0) {
      parts.push({ text: ' ' });
    }

    const role: 'user' | 'model' = msg.role === 'model' ? 'model' : 'user';
    const last = mapped[mapped.length - 1];
    if (last && last.role === role) {
      last.parts.push(...parts);
    } else {
      mapped.push({ role, parts });
    }
  }

  // Gemini expects conversations to begin with a user turn
  while (mapped.length > 1 && mapped[0].role === 'model') {
    mapped.shift();
  }

  return mapped;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      model: MODEL_NAME,
      configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    });
  });

  // Streaming conversational chat endpoint
  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    const body = req.body as {
      messages?: IncomingChatMessage[];
      responseStyle?: 'balanced' | 'concise' | 'detailed';
      userName?: string;
    };

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required and cannot be empty.' });
      return;
    }

    const validMessages = body.messages.filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'model') &&
        (typeof m.content === 'string' || (Array.isArray(m.attachments) && m.attachments.length > 0))
    );

    if (validMessages.length === 0) {
      res.status(400).json({ error: 'No valid messages supplied.' });
      return;
    }

    let styleHint = '';
    if (body.responseStyle === 'concise') {
      styleHint = '\n\nPreference: Keep answers crisp, direct, and concise unless the user requests depth.';
    } else if (body.responseStyle === 'detailed') {
      styleHint = '\n\nPreference: Provide thorough, comprehensive explanations with examples and structured sections.';
    }

    const userHint =
      typeof body.userName === 'string' && body.userName.trim()
        ? `\n\nThe user's name is ${body.userName.trim().slice(0, 60)}.`
        : '';

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    try {
      const ai = getGeminiClient();
      const contents = buildGeminiContents(validMessages);

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const thinkingLevel =
        body.responseStyle === 'detailed'
          ? ThinkingLevel.MEDIUM
          : ThinkingLevel.LOW;

      const stream = await withTransientRetry(
        () =>
          ai.models.generateContentStream({
            model: MODEL_NAME,
            contents,
            config: {
              systemInstruction: NEXA_SYSTEM_INSTRUCTION + styleHint + userHint,
              thinkingConfig: { thinkingLevel },
            },
          }),
        { isAborted: () => clientClosed }
      );

      for await (const chunk of stream) {
        if (clientClosed) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (error) {
      const formatted = formatGeminiError(error);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message });
      } else if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  // Smart Notes AI Actions
  app.post('/api/notes/ai', async (req: Request, res: Response) => {
    const body = req.body as {
      action?: 'summarize' | 'improve' | 'checklist' | 'title';
      title?: string;
      content?: string;
    };

    const allowedActions = new Set(['summarize', 'improve', 'checklist', 'title']);
    if (!body || !body.action || !allowedActions.has(body.action)) {
      res.status(400).json({ error: 'Invalid note AI action.' });
      return;
    }

    const noteContent = typeof body.content === 'string' ? body.content.trim() : '';
    const noteTitle = typeof body.title === 'string' ? body.title.trim() : '';

    if (!noteContent && !noteTitle) {
      res.status(400).json({ error: 'Please add note content before running an AI action.' });
      return;
    }

    const prompts: Record<string, string> = {
      summarize: `Summarize the following note clearly in 3-5 concise bullet points highlighting key takeaways and action items. Return only the summary.\n\nTitle: ${noteTitle || 'Untitled'}\nContent:\n${noteContent}`,
      improve: `Improve the clarity, structure, and grammar of the following note while preserving the author's meaning and intent. Return only the improved note text.\n\nTitle: ${noteTitle || 'Untitled'}\nContent:\n${noteContent}`,
      checklist: `Convert the following note into an actionable Markdown checklist using "- [ ] " items. Group logically if helpful. Return only the checklist.\n\nTitle: ${noteTitle || 'Untitled'}\nContent:\n${noteContent}`,
      title: `Generate a concise, clear, descriptive title (maximum 8 words, no quotes, no trailing punctuation) for the following note. Return only the title text.\n\nCurrent Title: ${noteTitle || 'None'}\nContent:\n${noteContent}`,
    };

    try {
      const ai = getGeminiClient();
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompts[body.action!],
          config: {
            systemInstruction:
              'You are NEXA, an intelligent note-taking and productivity assistant. Follow instructions precisely and return clean output without filler preambles.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const resultText = (response.text || '').trim();
      if (!resultText) {
        res.status(502).json({ error: 'The AI returned an empty response. Please try again.' });
        return;
      }

      res.json({ result: resultText });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Writing Assistant (Streaming)
  app.post('/api/writing/stream', async (req: Request, res: Response) => {
    const body = req.body as {
      mode?: string;
      tone?: string;
      prompt?: string;
      sourceText?: string;
    };

    const allowedModes = new Set([
      'email',
      'assignment',
      'summary',
      'rewrite',
      'grammar',
      'tone',
      'social',
      'project',
      'explain',
    ]);
    const allowedTones = new Set([
      'Professional',
      'Casual',
      'Academic',
      'Friendly',
      'Concise',
    ]);

    if (!body || !body.mode || !allowedModes.has(body.mode)) {
      res.status(400).json({ error: 'Please select a valid writing mode.' });
      return;
    }

    const tone = body.tone && allowedTones.has(body.tone) ? body.tone : 'Professional';
    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const sourceText = typeof body.sourceText === 'string' ? body.sourceText.trim() : '';

    if (!userPrompt && !sourceText) {
      res.status(400).json({ error: 'Please provide instructions or source text to generate content.' });
      return;
    }

    const modeInstructions: Record<string, string> = {
      email: 'Write a well-structured email with an appropriate subject line, greeting, body, and sign-off.',
      assignment: 'Write a structured, well-reasoned academic assignment or essay response with clear sections.',
      summary: 'Create a clear, structured summary capturing the core thesis and key points.',
      rewrite: 'Rewrite the provided text to elevate clarity, flow, and impact while retaining its core message.',
      grammar: 'Correct grammar, spelling, punctuation, and awkward phrasing while preserving the original voice.',
      tone: `Adapt the provided text to match the requested ${tone} tone.`,
      social: 'Generate engaging social media captions (provide 3 distinct variations ready to post).',
      project: 'Write a compelling, structured project description covering purpose, architecture/features, and outcomes.',
      explain: 'Explain the technical concept step-by-step with clear analogies and practical examples.',
    };

    const combinedPrompt = [
      `Task: ${modeInstructions[body.mode]}`,
      `Requested Tone: ${tone}`,
      userPrompt ? `Instructions / Topic:\n${userPrompt}` : '',
      sourceText ? `Source Text:\n${sourceText}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    try {
      const ai = getGeminiClient();

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const stream = await withTransientRetry(
        () =>
          ai.models.generateContentStream({
            model: MODEL_NAME,
            contents: combinedPrompt,
            config: {
              systemInstruction: `${NEXA_SYSTEM_INSTRUCTION}\n\nYou are operating in the AI Writing Studio. Output clean, ready-to-use writing directly in the requested tone without meta-commentary unless helpful.`,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          }),
        { isAborted: () => clientClosed }
      );

      for await (const chunk of stream) {
        if (clientClosed) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (error) {
      const formatted = formatGeminiError(error);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message });
      } else if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  // Error fallback for /api routes
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXA AI workspace server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NEXA AI server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
