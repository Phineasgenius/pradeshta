'use client';

import { useState } from 'react';
import type { QuickSendResponse, LatLng } from '@/types';
import { Badge } from '@/components/ui/badge';

const ALL_CATEGORIES = [
  'pothole', 'road_damage', 'footpath', 'speed_bump', 'road_marking',
  'water_leak', 'no_water', 'water_quality', 'drainage_overflow',
  'power_outage', 'exposed_wire', 'transformer', 'electric_pole',
  'garbage_dump', 'overflowing_bin', 'open_defecation', 'dead_animal',
  'broken_light', 'no_light', 'flickering_light', 'fallen_pole',
  'blocked_drain', 'manhole_open', 'flooding', 'sewage_leak'
];

interface ReportPreviewProps {
  photoUrl?: string;
  analysis?: QuickSendResponse;
  position?: LatLng;
  onSubmit: (data: { category: string; severity: number; description: string; address?: string }) => void;
  onRetake: () => void;
  submitting?: boolean;
}

export function ReportPreview({
  photoUrl,
  analysis,
  position,
  onSubmit,
  onRetake,
  submitting = false,
}: ReportPreviewProps) {
  const [category, setCategory] = useState(analysis?.category || 'pothole');
  const [severity, setSeverity] = useState(analysis?.severity || 3);
  const [description, setDescription] = useState(analysis?.description || '');
  const [address, setAddress] = useState('');
  const [overrideBlocked, setOverrideBlocked] = useState(false);

  const isInvalid = analysis?.is_valid === false && analysis.confidence > 0.8;
  const isBlocked = isInvalid && !overrideBlocked;

  return (
    <div className="space-y-4">
      {photoUrl && (
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
          <img src={photoUrl} alt="Captured civic issue" className="h-full w-full object-cover" />
        </div>
      )}

      {analysis && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              AI Smart Check
            </span>
            <span className="text-xs text-zinc-400">
              {Math.round((analysis.confidence || 0.9) * 100)}% match
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant={analysis.is_valid ? 'success' : 'danger'}>
              {analysis.is_valid ? 'Valid Civic Issue' : 'Irrelevant Image'}
            </Badge>
            <Badge variant="info">Category: {category.replace('_', ' ')}</Badge>
            <Badge variant="warning">Severity: {severity}/5</Badge>
          </div>

          {isInvalid && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-400 space-y-2">
              <p className="font-medium">
                ⚠️ The AI detected that this photo may not depict a public civic infrastructure problem.
              </p>
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={overrideBlocked}
                  onChange={(e) => setOverrideBlocked(e.target.checked)}
                  className="rounded text-cyan-600 focus:ring-cyan-500"
                />
                <span>I confirm this is a genuine community issue and wish to proceed</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Editable Fields */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Severity (1 = Minor, 5 = Critical Danger)
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSeverity(lvl)}
                className={`py-2 text-xs font-semibold rounded-lg border transition ${
                  severity === lvl
                    ? 'bg-cyan-600 border-cyan-600 text-white shadow-sm'
                    : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Describe the issue in detail..."
            className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Address / Landmark (optional)
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. Near Indiranagar Metro Station"
            className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        {position && (
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span>📍 Auto GPS:</span>
            <span className="font-mono">{position.lat.toFixed(5)}, {position.lng.toFixed(5)}</span>
          </div>
        )}
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onRetake}
          disabled={submitting}
          className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition disabled:opacity-50"
        >
          Retake Photo
        </button>
        <button
          type="button"
          onClick={() => onSubmit({ category, severity, description, address })}
          disabled={isBlocked || submitting}
          className="flex-1 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-cyan-600/20"
        >
          {submitting ? 'Submitting...' : 'Submit Report'}
        </button>
      </div>
    </div>
  );
}
