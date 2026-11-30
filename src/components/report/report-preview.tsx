'use client';

import type { QuickSendResponse, LatLng } from '@/types';
import { Badge } from '@/components/ui/badge';

interface ReportPreviewProps {
  photoUrl?: string;
  analysis?: QuickSendResponse;
  position?: LatLng;
  onSubmit: () => void;
  onRetake: () => void;
}

export function ReportPreview({ photoUrl, analysis, position, onSubmit, onRetake }: ReportPreviewProps) {
  // TODO: Wire to actual data

  return (
    <div className="space-y-4">
      {photoUrl && (
        <img src={photoUrl} alt="Issue" className="w-full rounded-xl object-cover aspect-[4/3]" />
      )}

      {analysis && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Badge variant={analysis.is_valid ? 'success' : 'danger'}>
              {analysis.is_valid ? 'Valid Issue' : 'Invalid'}
            </Badge>
            <Badge variant="info">{analysis.category}</Badge>
            <Badge variant="warning">Severity: {analysis.severity}</Badge>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">{analysis.description}</p>
          <p className="text-xs text-gray-400">Confidence: {(analysis.confidence * 100).toFixed(0)}%</p>
        </div>
      )}

      {position && (
        <p className="text-xs text-gray-500">📍 {position.lat.toFixed(4)}, {position.lng.toFixed(4)}</p>
      )}

      <div className="flex gap-3">
        <button onClick={onRetake} className="flex-1 rounded-xl border border-gray-300 dark:border-gray-600 px-4 py-2.5 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
          Retake
        </button>
        <button onClick={onSubmit} className="flex-1 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 text-sm font-medium transition">
          Submit Report
        </button>
      </div>
    </div>
  );
}
