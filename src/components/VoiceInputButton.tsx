import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square } from 'lucide-react';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface VoiceInputButtonProps {
  onTranscriptUpdate: (finalText: string, interimText: string) => void;
  onError: (message: string) => void;
  onListeningChange?: (listening: boolean) => void;
  disabled?: boolean;
}

export function VoiceInputButton({
  onTranscriptUpdate,
  onError,
  onListeningChange,
  disabled = false,
}: VoiceInputButtonProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [supported] = useState(() => Boolean(getSpeechRecognition()));
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    onListeningChange?.(isRecording);
  }, [isRecording, onListeningChange]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const stopRecording = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    setIsRecording(false);
  };

  useEffect(() => {
    if (disabled && isRecording) {
      stopRecording();
    }
  }, [disabled, isRecording]);

  const toggleRecording = () => {
    if (!supported) {
      onError(
        'Voice input is not supported in this browser. Try Chrome, Edge, or Safari with Speech Recognition enabled.'
      );
      return;
    }

    if (isRecording) {
      stopRecording();
      return;
    }

    const Recognition = getSpeechRecognition();
    if (!Recognition) return;

    try {
      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-US';

      recognition.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item[0]?.transcript || '';
          if (item.isFinal) {
            finalTranscript += text;
          } else {
            interimTranscript += text;
          }
        }
        onTranscriptUpdate(finalTranscript, interimTranscript);
      };

      recognition.onerror = (event) => {
        setIsRecording(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          onError(
            'Microphone access was denied. Please allow microphone permissions in your browser settings.'
          );
        } else if (event.error === 'no-speech') {
          onError('No speech detected. Please speak closer to your microphone and try again.');
        } else if (event.error !== 'aborted') {
          onError(`Voice recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsRecording(true);
    } catch {
      setIsRecording(false);
      onError('Could not start voice recognition. Check microphone permissions.');
    }
  };

  return (
    <button
      type="button"
      onClick={toggleRecording}
      disabled={disabled}
      title={
        !supported
          ? 'Voice input unsupported in this browser'
          : isRecording
          ? 'Stop voice recording'
          : 'Start voice input'
      }
      aria-label={isRecording ? 'Stop voice recording' : 'Start voice input'}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
        !supported
          ? 'border-slate-200 text-slate-400 dark:border-white/[0.06] dark:text-[#555B66]'
          : isRecording
          ? 'border-red-500/40 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400'
          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#9298A5] dark:hover:border-white/[0.16] dark:hover:text-[#F4F5F7]'
      } disabled:opacity-40`}
    >
      {!supported ? (
        <MicOff className="h-4 w-4" />
      ) : isRecording ? (
        <Square className="h-3.5 w-3.5 fill-current" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
    </button>
  );
}
