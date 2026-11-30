'use client';

import { CATEGORIES } from '@/lib/categories';
import type { LatLng } from '@/types';

export interface ReportDraft {
  category: string;
  severity: number;
  description: string;
}

interface ReportPreviewProps {
  photoUrl: string;
  position: LatLng | null;
  draft: ReportDraft;
  onChange: (changes: Partial<ReportDraft>) => void;
  /** Red message shown above the form (errors, spam limit, offline) */
  notice?: string | null;
  /** True when the AI is highly confident this is not a real civic issue photo */
  blocked?: boolean;
  /** True when the AI could not analyse the photo, so fields are manual */
  fallback?: boolean;
  submitting?: boolean;
  onSubmit: () => void;
  onRetake: () => void;
}

const SEVERITY_LABELS = ['Low', 'Minor', 'Moderate', 'High', 'Critical'];

export function ReportPreview({
  photoUrl,
  position,
  draft,
  onChange,
  notice,
  blocked,
  fallback,
  submitting,
  onSubmit,
  onRetake,
}: ReportPreviewProps) {
  const canSubmit = !blocked && !submitting && draft.description.trim().length > 0;

  return (
    <div className="space-y-4">
      <img src={photoUrl} alt="Issue" className="w-full rounded-xl object-cover aspect-[4/3]" />

      {blocked && (
        <p className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-200">
          This doesn&apos;t look like a real civic issue photo. Please retake it at the location of the problem.
        </p>
      )}

      {fallback && !blocked && (
        <p className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-3 text-xs text-zinc-600 dark:text-zinc-400">
          Automatic analysis isn&apos;t available right now. Please choose the category and describe the issue.
        </p>
      )}

      {notice && (
        <p className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
          {notice}
        </p>
      )}

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-zinc-500">Category</label>
        <select
          value={draft.category}
          onChange={(e) => onChange({ category: e.target.value })}
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-zinc-500">Severity</label>
        <div className="grid grid-cols-5 gap-1.5">
          {SEVERITY_LABELS.map((label, i) => {
            const value = i + 1;
            const active = draft.severity === value;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onChange({ severity: value })}
                className={`rounded-lg border px-1 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-cyan-600 bg-cyan-600 text-white'
                    : 'border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-300 hover:border-cyan-500'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-zinc-500">Description</label>
        <textarea
          value={draft.description}
          onChange={(e) => onChange({ description: e.target.value })}
          rows={4}
          maxLength={1000}
          placeholder="Describe the issue"
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
      </div>

      <p className="text-xs text-zinc-500">
        {position
          ? `📍 ${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`
          : '⚠️ Location not available yet'}
      </p>

      <div className="flex gap-3">
        <button
          onClick={onRetake}
          disabled={submitting}
          className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-600 px-4 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition"
        >
          Retake
        </button>
        <button
          onClick={onSubmit}
          disabled={!canSubmit}
          className="flex-1 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white px-4 py-2.5 text-sm font-medium transition"
        >
          {submitting ? 'Submitting…' : 'Submit Report'}
        </button>
      </div>
    </div>
  );
}
