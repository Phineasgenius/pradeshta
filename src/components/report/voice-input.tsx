'use client';

import { useState, useRef } from 'react';
import { useTranslation } from '@/lib/i18n/context';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
}

const LANG_MAP: Record<string, string> = {
  kn: 'kn-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
  pa: 'pa-IN',
  en: 'en-IN',
};

export function VoiceInput({ onTranscript }: VoiceInputProps) {
  const { locale } = useTranslation();
  const [recording, setRecording] = useState(false);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const toggleRecording = async () => {
    if (recording) {
      // Stop recording
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    // Start speech recognition
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = LANG_MAP[locale] || 'en-IN';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          if (transcript) {
            onTranscript(transcript);
          }
        };

        recognition.onerror = (event: any) => {
          console.warn('Speech recognition error:', event.error);
        };

        recognition.onend = () => {
          setRecording(false);
        };

        recognition.start();
        recognitionRef.current = recognition;
        setRecording(true);
        return;
      } catch (err) {
        console.warn('Native speech recognition failed to start, falling back to MediaRecorder:', err);
      }
    }

    // MediaRecorder fallback to /api/transcribe
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const formData = new FormData();
        formData.append('audio', audioBlob, 'recording.webm');
        formData.append('language', locale);

        try {
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            body: formData,
          });
          if (res.ok) {
            const data = await res.json();
            if (data.text) {
              onTranscript(data.text);
            }
          }
        } catch (err) {
          console.error('Transcription API error:', err);
        }
      };

      mediaRecorder.start();
      mediaRecorderRef.current = mediaRecorder;
      setRecording(true);
    } catch (err) {
      console.error('Microphone access denied:', err);
    }
  };

  return (
    <button
      type="button"
      onClick={toggleRecording}
      className={`rounded-full p-2.5 transition flex items-center justify-center ${
        recording
          ? 'bg-red-500 text-white animate-pulse ring-4 ring-red-500/30'
          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
      }`}
      aria-label={recording ? 'Stop voice recording' : 'Speak to report in regional language'}
      title={recording ? 'Stop recording' : `Voice input (${LANG_MAP[locale] || 'en-IN'})`}
    >
      <span className="text-base">{recording ? '⏹️' : '🎤'}</span>
    </button>
  );
}
