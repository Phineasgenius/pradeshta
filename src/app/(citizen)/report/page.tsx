'use client';

import { useState } from 'react';
import { useGeolocation } from '@/hooks/useGeolocation';

export default function ReportPage() {
  const { position, loading: geoLoading } = useGeolocation();
  const [step, setStep] = useState<'capture' | 'preview' | 'submitting' | 'done'>('capture');

  return (
    <div className="min-h-screen p-4">
      <h1 className="text-xl font-bold mb-4">Report an Issue</h1>

      {step === 'capture' && (
        <div className="space-y-4">
          {/* TODO: Replace with CameraCapture component */}
          <div className="aspect-[4/3] bg-gray-200 dark:bg-gray-800 rounded-xl flex items-center justify-center">
            <p className="text-gray-500">📷 Camera viewfinder</p>
          </div>
          <button
            onClick={() => setStep('preview')}
            className="w-full bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl px-4 py-3 font-medium"
          >
            Capture Photo
          </button>
          <p className="text-xs text-gray-500 text-center">
            {geoLoading
              ? '📍 Getting your location...'
              : position
                ? `📍 ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`
                : '⚠️ Location unavailable'}
          </p>
        </div>
      )}

      {step === 'preview' && (
        <div className="space-y-4">
          {/* TODO: Replace with ReportPreview component */}
          <p className="text-gray-500">Preview & AI analysis will appear here</p>
          <button
            onClick={() => setStep('submitting')}
            className="w-full bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl px-4 py-3 font-medium"
          >
            Submit Report
          </button>
          <button
            onClick={() => setStep('capture')}
            className="w-full text-gray-500 hover:text-cyan-600"
          >
            Retake Photo
          </button>
        </div>
      )}

      {step === 'submitting' && (
        <div className="text-center py-12">
          <div className="animate-spin h-8 w-8 border-4 border-cyan-600 border-t-transparent rounded-full mx-auto" />
          <p className="mt-4 text-gray-500">Analyzing & submitting...</p>
        </div>
      )}

      {step === 'done' && (
        <div className="text-center py-12">
          <p className="text-4xl">✅</p>
          <p className="mt-2 font-medium">Issue Reported!</p>
          <p className="text-sm text-gray-500 mt-1">
            Thank you for being an active citizen.
          </p>
        </div>
      )}
    </div>
  );
}
