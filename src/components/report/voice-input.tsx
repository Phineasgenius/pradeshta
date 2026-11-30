'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/lib/i18n/context';
import { blobToWav16k } from '@/lib/audio/wav';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
}

const MAX_SECONDS = 60;
type State = 'idle' | 'recording' | 'transcribing';

const LOCALE_TO_SPEECH_LANG: Record<string, string> = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
  pa: 'pa-IN',
};

export function VoiceInput({ onTranscript }: VoiceInputProps) {
  const { locale, t } = useTranslation();
  const [state, setState] = useState<State>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [interimText, setInterimText] = useState('');

  const recognitionRef = useRef<any>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (_) {}
      recognitionRef.current = null;
    }
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setInterimText('');
  };

  useEffect(() => cleanup, []);

  const stop = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
    }
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      try {
        recorderRef.current.stop();
      } catch (_) {}
    }
  };

  const startFallbackRecorder = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(t('voice.error', "Speech recognition not supported in this browser. Please type."));
      setState('idle');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        cleanup();
        setState('transcribing');
        try {
          const raw = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const wav = await blobToWav16k(raw);
          const form = new FormData();
          form.append('audio', wav, 'voice.wav');
          form.append('language', locale || 'en');

          const res = await fetch('/api/transcribe', { method: 'POST', body: form });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || `HTTP ${res.status}`);
          }
          const data = await res.json();
          if (data.text) {
            onTranscript(String(data.text));
          } else {
            setError(t('voice.error', "Couldn't detect speech. Try speaking louder or type."));
          }
        } catch (err) {
          console.error('Server voice transcription failed:', err);
          setError(t('voice.error', "Couldn't transcribe. Please type instead."));
        } finally {
          setState('idle');
          setSeconds(0);
        }
      };

      recorder.start();
      setState('recording');
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) stop();
          return s + 1;
        });
      }, 1000);
    } catch (err) {
      console.error('Microphone error:', err);
      cleanup();
      setError(t('voice.denied', 'Microphone access is blocked. Allow it in your browser settings.'));
      setState('idle');
    }
  };

  const start = async () => {
    setError('');
    setInterimText('');

    // Check for native browser SpeechRecognition API (Chrome, Safari, Edge, Android)
    const SpeechRecognition =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognitionRef.current = recognition;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = LOCALE_TO_SPEECH_LANG[locale] || 'en-IN';

        let finalTranscript = '';

        recognition.onstart = () => {
          setState('recording');
          setSeconds(0);
          timerRef.current = setInterval(() => {
            setSeconds((s) => {
              if (s + 1 >= MAX_SECONDS) stop();
              return s + 1;
            });
          }, 1000);
        };

        recognition.onresult = (event: any) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript + ' ';
              onTranscript(transcript.trim());
            } else {
              interim += transcript;
            }
          }
          setInterimText(interim);
        };

        recognition.onerror = (event: any) => {
          console.warn('SpeechRecognition error:', event.error);
          if (event.error === 'not-allowed') {
            setError(t('voice.denied', 'Microphone permission denied.'));
            cleanup();
            setState('idle');
          } else if (event.error === 'no-speech') {
            // benign, silence detected
          } else {
            // Fall back to media recording
            cleanup();
            startFallbackRecorder();
          }
        };

        recognition.onend = () => {
          cleanup();
          setState('idle');
          setSeconds(0);
        };

        recognition.start();
        return;
      } catch (err) {
        console.warn('Web Speech API failed to initialize, using MediaRecorder fallback:', err);
      }
    }

    // Fallback path
    startFallbackRecorder();
  };

  const recording = state === 'recording';
  const busy = state === 'transcribing';

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={recording ? stop : start}
        disabled={busy}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-95 disabled:opacity-60 shadow-sm ${
          recording
            ? 'border-red-500 bg-red-500 text-white animate-pulse'
            : 'border-teal-600/30 dark:border-teal-500/30 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50'
        }`}
        aria-label={recording ? t('voice.stop', 'Stop') : t('voice.start', 'Speak')}
      >
        {recording ? (
          <span className="h-2 w-2 rounded-full bg-white animate-ping" />
        ) : busy ? (
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <svg className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 14a3 3 0 003-3V6a3 3 0 10-6 0v5a3 3 0 003 3zm0 0v4m-4 0h8M5 11a7 7 0 0014 0" />
          </svg>
        )}
        <span>
          {recording
            ? `${t('voice.stop', 'Tap to Stop')} · ${seconds}s`
            : busy
              ? t('voice.transcribing', 'Transcribing…')
              : `🎙️ ${t('voice.start', 'Speak / Voice')}`}
        </span>
      </button>

      {recording && (
        <div className="text-right">
          <span className="text-[11px] font-medium text-teal-600 dark:text-teal-400">
            {t('voice.listening', 'Listening… speak now')}
          </span>
          {interimText && (
            <p className="max-w-[16rem] text-right text-[11px] text-zinc-500 italic truncate">
              "{interimText}"
            </p>
          )}
        </div>
      )}

      {error && (
        <span className="max-w-[16rem] text-right text-[11px] text-red-600 dark:text-red-400 font-medium">
          {error}
        </span>
      )}
    </div>
  );
}
