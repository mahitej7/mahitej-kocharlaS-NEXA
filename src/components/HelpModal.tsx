import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Keyboard, Mic, Paperclip, ShieldCheck, X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/[0.1] dark:bg-[#121419]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-white/[0.08]">
              <div>
                <h2
                  id="help-modal-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-[#F4F5F7]"
                >
                  NEXA AI Command Guide
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#9298A5]">
                  Keyboard controls, command palette, voice capture, and attachments.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-[#9298A5] dark:hover:bg-[#191C23] dark:hover:text-[#F4F5F7]"
                aria-label="Close help modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-slate-700 dark:text-[#9298A5]">
              <div className="flex items-start gap-3">
                <Keyboard className="mt-0.5 h-4 w-4 shrink-0 text-[#3B62F6] dark:text-[#6D8DFF]" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-[#F4F5F7]">
                    Keyboard Controls &amp; Command Palette
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Press <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 dark:border-white/10 dark:bg-[#191C23] dark:text-[#F4F5F7]">⌘K</kbd> or{' '}
                    <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 dark:border-white/10 dark:bg-[#191C23] dark:text-[#F4F5F7]">Ctrl + K</kbd> anywhere to open the Command Palette. In chat, press{' '}
                    <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 dark:border-white/10 dark:bg-[#191C23] dark:text-[#F4F5F7]">Enter</kbd> to send and{' '}
                    <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 dark:border-white/10 dark:bg-[#191C23] dark:text-[#F4F5F7]">Shift + Enter</kbd> for a new line.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[#3B62F6] dark:text-[#6D8DFF]" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-[#F4F5F7]">
                    Voice Dictation
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Use the microphone control in Overview or AI Assistant to dictate via your browser&apos;s Speech Recognition API and review text before sending.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Paperclip className="mt-0.5 h-4 w-4 shrink-0 text-[#3B62F6] dark:text-[#6D8DFF]" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-[#F4F5F7]">
                    File &amp; Image Attachments
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Attach PNG, JPEG, WEBP images, PDFs, or text/code files (.txt, .md, .json, .csv) up to 5 MB per file.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3B62F6] dark:text-[#6D8DFF]" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-[#F4F5F7]">
                    Persistence &amp; Server Security
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Conversations, notes, and tasks persist locally in your browser. All AI generation runs through secure server endpoints.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-9 rounded-lg bg-[#3B62F6] px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2F54E8] dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
