'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/lib/i18n/context';
import { blobToWav16k } from '@/lib/audio/wav';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
}

const MAX_SECONDS = 60;
type State = 'idle' | 'recording' | 'transcribing';

export function VoiceInput({ onTranscript }: VoiceInputProps) {
  const { locale, t } = useTranslation();
  const [state, setState] = useState<State>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };

  useEffect(() => cleanup, []);

  const stop = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') recorderRef.current.stop();
  };

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(t('voice.error', "Couldn't transcribe. Try again or type instead."));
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
          form.append('language', locale);
          const res = await fetch('/api/transcribe', { method: 'POST', body: form });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (data.text) onTranscript(String(data.text));
          else setError(t('voice.error', "Couldn't transcribe. Try again or type instead."));
        } catch (err) {
          console.error('Voice transcription failed:', err);
          setError(t('voice.error', "Couldn't transcribe. Try again or type instead."));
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
    }
  };

  const recording = state === 'recording';
  const busy = state === 'transcribing';

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={recording ? stop : start}
        disabled={busy}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
          recording
            ? 'border-red-500 bg-red-500 text-white'
            : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
        }`}
        aria-label={recording ? t('voice.stop', 'Stop') : t('voice.start', 'Speak')}
      >
        {recording ? (
          <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
        ) : busy ? (
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 14a3 3 0 003-3V6a3 3 0 10-6 0v5a3 3 0 003 3zm0 0v4m-4 0h8M5 11a7 7 0 0014 0" />
          </svg>
        )}
        <span>
          {recording
            ? `${t('voice.stop', 'Stop')} · ${seconds}s`
            : busy
              ? t('voice.transcribing', 'Transcribing…')
              : t('voice.start', 'Speak')}
        </span>
      </button>
      {recording && (
        <span className="text-[11px] text-zinc-500">{t('voice.listening', 'Listening… tap to stop')}</span>
      )}
      {error && <span className="max-w-[16rem] text-right text-[11px] text-red-600 dark:text-red-400">{error}</span>}
    </div>
  );
}
