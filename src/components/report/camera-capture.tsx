'use client';

import { useRef, useState } from 'react';

interface CameraCaptureProps {
  onCapture: (file: File) => void;
}

export function CameraCapture({ onCapture }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [streaming, setStreaming] = useState(false);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setStreaming(true);
      }
    } catch (err) {
      console.error('Camera error:', err);
      // TODO: Show error toast
    }
  };

  const capture = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(videoRef.current, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
        onCapture(file);
        // Stop camera
        const stream = videoRef.current?.srcObject as MediaStream;
        stream?.getTracks().forEach((t) => t.stop());
        setStreaming(false);
      }
    }, 'image/jpeg', 0.9);
  };

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
        <video ref={videoRef} autoPlay playsInline className="h-full w-full object-cover" />
        {!streaming && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
            <button onClick={startCamera} className="text-white text-sm bg-cyan-600 rounded-lg px-4 py-2">
              📷 Open Camera
            </button>
          </div>
        )}
      </div>
      {streaming && (
        <button
          onClick={capture}
          className="w-full bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl px-4 py-3 font-medium"
        >
          Capture Photo
        </button>
      )}
    </div>
  );
}
