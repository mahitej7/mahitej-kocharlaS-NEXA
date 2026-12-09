import { motion } from 'motion/react';

export type NexaIntelligenceState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'responding';

interface NexaIntelligenceIndicatorProps {
  state: NexaIntelligenceState;
}

const STATE_LABEL: Record<NexaIntelligenceState, string> = {
  idle: 'Idle',
  listening: 'Listening',
  processing: 'Processing',
  responding: 'Responding',
};

export function NexaIntelligenceIndicator({
  state,
}: NexaIntelligenceIndicatorProps) {
  const isIdle = state === 'idle';
  const isListening = state === 'listening';
  const isProcessing = state === 'processing';
  const isResponding = state === 'responding';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`NEXA intelligence state: ${STATE_LABEL[state]}`}
      className="inline-flex items-center gap-2 whitespace-nowrap shrink-0"
    >
      {/* Precision 3-Bar Architectural Phase Matrix (transform/opacity only) */}
      <span className="flex h-3.5 items-center gap-[2.5px]" aria-hidden="true">
        {[0, 1, 2].map((idx) => {
          if (isIdle) {
            return (
              <span
                key={idx}
                className="h-2.5 w-[2px] rounded-[1px] bg-slate-400/70 transition-opacity duration-200 dark:bg-[#9298A5]/70"
                style={{
                  transform: idx === 1 ? 'scaleY(0.85)' : 'scaleY(0.55)',
                }}
              />
            );
          }

          if (isListening) {
            return (
              <motion.span
                key={idx}
                className="h-3 w-[2px] origin-center rounded-[1px] bg-[#3B62F6] dark:bg-[#6D8DFF]"
                animate={{
                  scaleY: [0.35, 1, 0.45, 0.9, 0.35],
                  opacity: [0.65, 1, 0.75, 1, 0.65],
                }}
                transition={{
                  duration: 1.05,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: idx * 0.14,
                }}
              />
            );
          }

          if (isProcessing) {
            return (
              <motion.span
                key={idx}
                className="h-2.5 w-[2px] origin-center rounded-[1px] bg-indigo-500 dark:bg-[#818CF8]"
                animate={{
                  opacity: [0.25, 1, 0.25],
                  scaleY: [0.6, 1, 0.6],
                }}
                transition={{
                  duration: 1.15,
                  repeat: Infinity,
                  ease: [0.16, 1, 0.3, 1],
                  delay: idx * 0.2,
                }}
              />
            );
          }

          // Responding
          return (
            <motion.span
              key={idx}
              className="h-3 w-[2px] origin-center rounded-[1px] bg-[#3B62F6] dark:bg-[#6D8DFF]"
              animate={{
                scaleY: [0.5, 1, 0.6],
                opacity: [0.7, 1, 0.7],
              }}
              transition={{
                duration: 0.75,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: idx * 0.1,
              }}
            />
          );
        })}
      </span>

      <span
        className={`font-mono text-[11px] font-medium tracking-tight transition-colors duration-150 ${
          isIdle
            ? 'text-slate-400 dark:text-[#6B7280]'
            : isProcessing
            ? 'text-indigo-600 dark:text-[#A5B4FC]'
            : isListening || isResponding
            ? 'text-[#3B62F6] dark:text-[#6D8DFF]'
            : 'text-slate-500 dark:text-[#9298A5]'
        }`}
      >
        {STATE_LABEL[state]}
      </span>
    </div>
  );
}
