'use client';

import { useState } from 'react';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
}

export function VoiceInput({ onTranscript }: VoiceInputProps) {
  const [recording, setRecording] = useState(false);

  const toggleRecording = async () => {
    if (recording) {
      setRecording(false);
      // TODO: Stop recording, send audio to /api/transcribe
      onTranscript('TODO: Implement voice transcription');
    } else {
      setRecording(true);
      // TODO: Start recording using MediaRecorder API
    }
  };

  return (
    <button
      onClick={toggleRecording}
      className={`rounded-full p-3 transition ${
        recording
          ? 'bg-red-500 text-white animate-pulse'
          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
      }`}
      aria-label={recording ? 'Stop recording' : 'Start voice input'}
    >
      {recording ? '⏹️' : '🎤'}
    </button>
  );
}
