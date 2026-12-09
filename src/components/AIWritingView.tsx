import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FilePlus2,
  Loader2,
  RefreshCw,
  Square,
  Wand2,
} from 'lucide-react';
import type { WritingMode, WritingTone } from '../types/workspace';
import { streamWritingGeneration } from '../services/geminiClient';
import { copyTextToClipboard } from '../services/storage';

const WRITING_MODES: Array<{ id: WritingMode; label: string; hint: string }> = [
  { id: 'email', label: 'Professional Email', hint: 'Recipient, purpose, and key points' },
  { id: 'assignment', label: 'Assignment', hint: 'Topic, thesis, or assignment prompt' },
  { id: 'summary', label: 'Summary', hint: 'Paste the text or describe what to summarize' },
  { id: 'rewrite', label: 'Rewrite', hint: 'Specify how you want the source text improved' },
  { id: 'grammar', label: 'Grammar Fix', hint: 'Paste text below to correct grammar and clarity' },
  { id: 'tone', label: 'Change Tone', hint: 'Paste text below and pick your target tone' },
  { id: 'social', label: 'Social Caption', hint: 'Topic, platform, or announcement details' },
  { id: 'project', label: 'Project Description', hint: 'Project name, stack, and core problem solved' },
  { id: 'explain', label: 'Explain Concept', hint: 'Technical subject or concept to break down' },
];

const WRITING_TONES: WritingTone[] = [
  'Professional',
  'Casual',
  'Academic',
  'Friendly',
  'Concise',
];

interface AIWritingViewProps {
  initialMode?: WritingMode;
  onSaveAsNote: (title: string, content: string) => void;
  onRecordActivity: (label: string) => void;
}

export function AIWritingView({
  initialMode,
  onSaveAsNote,
  onRecordActivity,
}: AIWritingViewProps) {
  const [mode, setMode] = useState<WritingMode>(initialMode || 'email');
  const [tone, setTone] = useState<WritingTone>('Professional');
  const [prompt, setPrompt] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [output, setOutput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNoteFeedback, setSavedNoteFeedback] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  const currentModeInfo = WRITING_MODES.find((m) => m.id === mode) || WRITING_MODES[0];

  const handleGenerate = async () => {
    if (isGenerating) return;
    if (!prompt.trim() && !sourceText.trim()) {
      setErrorMsg('Please enter instructions or source text before generating.');
      return;
    }

    setErrorMsg(null);
    setOutput('');
    setIsGenerating(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = '';

    await streamWritingGeneration(
      {
        mode,
        tone,
        prompt: prompt.trim(),
        sourceText: sourceText.trim(),
      },
      {
        signal: controller.signal,
        onChunk: (chunk) => {
          if (!isMountedRef.current || abortRef.current !== controller) return;
          accumulated += chunk;
          setOutput(accumulated);
        },
        onError: (err) => {
          if (abortRef.current === controller) abortRef.current = null;
          if (!isMountedRef.current) return;
          setErrorMsg(err);
          setIsGenerating(false);
        },
        onDone: () => {
          if (abortRef.current === controller) abortRef.current = null;
          if (isMountedRef.current) {
            setIsGenerating(false);
          }
          if (accumulated.trim()) {
            onRecordActivity(`Generated ${currentModeInfo.label} (${tone})`);
          }
        },
      }
    );
  };

  const handleCopy = async () => {
    if (!output) return;
    const ok = await copyTextToClipboard(output);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSaveNote = () => {
    if (!output.trim()) return;
    const title = prompt.trim()
      ? `${currentModeInfo.label}: ${prompt.trim().slice(0, 36)}`
      : `${currentModeInfo.label} (${tone})`;
    onSaveAsNote(title, output);
    setSavedNoteFeedback(true);
    setTimeout(() => setSavedNoteFeedback(false), 2000);
  };

  const wordCount = output.trim() ? output.trim().split(/\s+/).length : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
      <div className="border-b border-slate-200 pb-6 dark:border-white/[0.08]">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
          AI Writing Studio
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#9298A5]">
          Draft, rewrite, proofread, and adapt prose across precision tones.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-white/[0.08] dark:bg-[#121419]">
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
              Format
            </label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2">
              {WRITING_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    mode === m.id
                      ? 'border-[#3B62F6]/45 bg-[#3B62F6]/10 text-[#3B62F6] dark:border-[#6D8DFF]/45 dark:bg-[#6D8DFF]/10 dark:text-[#6D8DFF]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#191C23]/60 dark:text-[#CBD5E1] dark:hover:bg-[#191C23]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
              Tone
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WRITING_TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tone === t
                      ? 'border-[#3B62F6] bg-[#3B62F6] text-white dark:border-[#6D8DFF] dark:bg-[#6D8DFF] dark:text-[#08090B]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#191C23]/60 dark:text-[#CBD5E1] dark:hover:bg-[#191C23]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
              Instructions / Topic
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={currentModeInfo.hint}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-[#6D8DFF]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
              Source Text (optional)
            </label>
            <textarea
              rows={4}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste draft or notes to rewrite, summarize, or proofread..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-[#6D8DFF]"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/5 p-3 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isGenerating ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:border-white/[0.12] dark:bg-[#191C23] dark:text-[#F4F5F7]"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop Generation</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={!prompt.trim() && !sourceText.trim()}
              className="flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#3B62F6] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2F54E8] disabled:opacity-35 dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Generate {currentModeInfo.label}</span>
            </button>
          )}
        </div>

        {/* Right Editable Draft Output */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-white/[0.08] dark:bg-[#121419]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
                Draft Output
              </span>
              {isGenerating && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6D8DFF]" />
              )}
              <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-[#6B7280]">
                {wordCount} words
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!output.trim() || isGenerating}
                onClick={handleSaveNote}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#CBD5E1] dark:hover:text-[#F4F5F7]"
              >
                {savedNoteFeedback ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <FilePlus2 className="h-3.5 w-3.5" />
                    <span>Save as Note</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={(!prompt.trim() && !sourceText.trim()) || isGenerating}
                onClick={() => void handleGenerate()}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 whitespace-nowrap shrink-0 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#CBD5E1] dark:hover:text-[#F4F5F7]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>

              <button
                type="button"
                disabled={!output.trim()}
                onClick={() => void handleCopy()}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-[#3B62F6] px-3 text-xs font-medium text-white transition-colors hover:bg-[#2F54E8] disabled:opacity-35 whitespace-nowrap shrink-0 dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <textarea
            value={output}
            onChange={(e) => setOutput(e.target.value)}
            placeholder="Generated writing streams here. Edit freely before copying or saving to Smart Notes."
            aria-label="Generated writing output"
            className="mt-4 min-h-[430px] flex-1 resize-none bg-transparent text-[15px] leading-[1.7] text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-[#E5E7EB] dark:placeholder:text-[#555B66]"
          />
        </div>
      </div>
    </div>
  );
}
