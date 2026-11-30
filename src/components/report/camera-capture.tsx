'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface CameraCaptureProps {
  onCapture: (file: File) => void;
}

// Test mode only: set NEXT_PUBLIC_ALLOW_GALLERY=true to also allow picking a photo.
// Leave it unset in production so only live camera photos are accepted.
const ALLOW_GALLERY = process.env.NEXT_PUBLIC_ALLOW_GALLERY === 'true';

export function CameraCapture({ onCapture }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    requestRef.current += 1; // invalidate any camera request still pending
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera is not available. Open the site over HTTPS in a modern browser.');
      return;
    }

    const requestId = ++requestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      // A newer request or an unmount happened while waiting: discard this stream
      if (requestId !== requestRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {});
      }
      setReady(true);
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (name === 'NotAllowedError') {
        setError('Camera permission was denied. Allow camera access in your browser settings, then retry.');
      } else if (name === 'NotFoundError') {
        setError('No camera found on this device.');
      } else {
        setError('Could not start the camera. Please retry.');
      }
    }
  }, []);

  useEffect(() => {
    startCamera();
    return stopCamera;
  }, [startCamera, stopCamera]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopCamera();
        onCapture(new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.9
    );
  };

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    onCapture(file);
  };

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full object-cover"
        />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-900 p-4 text-center">
            {error ? (
              <>
                <p className="text-sm text-zinc-200">{error}</p>
                <button
                  onClick={startCamera}
                  className="text-sm text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg px-4 py-2"
                >
                  Retry camera
                </button>
              </>
            ) : (
              <p className="text-sm text-zinc-300">Starting camera…</p>
            )}
          </div>
        )}
      </div>

      <button
        onClick={capture}
        disabled={!ready}
        className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white rounded-xl px-4 py-3 font-medium transition"
      >
        Capture Photo
      </button>

      {ALLOW_GALLERY && (
        <label className="block text-center text-xs text-zinc-500 cursor-pointer hover:text-cyan-600">
          Test mode: choose a photo instead
          <input type="file" accept="image/*" onChange={onPickFile} className="hidden" />
        </label>
      )}
    </div>
  );
}
