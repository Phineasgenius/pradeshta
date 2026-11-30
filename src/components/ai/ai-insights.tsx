'use client';

import { useLabels } from '@/lib/i18n/labels';
import type { AIAnalysis, AIVerification } from '@/types';

const QUALITY_HINTS: Record<string, string> = {
  blurry: 'Photo is blurry. A sharper photo helps officers.',
  dark: 'Photo is dark. Use flash or retake in better light.',
  too_far: 'Problem is far away. A closer photo helps.',
  obstructed: 'Problem is partly hidden in the photo.',
};

function Chips({ items, tone }: { items: string[]; tone: 'red' | 'zinc' | 'teal' }) {
  const cls =
    tone === 'red'
      ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
      : tone === 'teal'
        ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900'
        : 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <span key={x} className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${cls}`}>
          {x}
        </span>
      ))}
    </div>
  );
}

export function ConfidenceMeter({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const color = pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className="flex items-center gap-2" title={`AI confidence ${pct}%`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[11px] font-semibold tabular-nums text-zinc-500">{pct}%</span>
    </div>
  );
}

interface Props {
  analysis: AIAnalysis;
  model?: string | null;
  compact?: boolean;
}

/** Card summarising the AI's detection & triage of a civic-issue photo. */
export function AIInsights({ analysis, model, compact }: Props) {
  const L = useLabels();
  const hint = QUALITY_HINTS[analysis.image_quality];

  return (
    <section className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-4 dark:border-teal-900 dark:bg-teal-950/20">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
          <span aria-hidden>✨</span> AI analysis
        </h3>
        <ConfidenceMeter value={analysis.confidence} />
      </div>

      {analysis.title && <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{analysis.title}</p>}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        <dt className="text-zinc-500">Detected</dt>
        <dd className="font-medium text-zinc-800 dark:text-zinc-200">{L.category(analysis.category)}</dd>
        {analysis.secondary_category && (
          <>
            <dt className="text-zinc-500">Also involves</dt>
            <dd className="font-medium text-zinc-800 dark:text-zinc-200">{L.category(analysis.secondary_category)}</dd>
          </>
        )}
        <dt className="text-zinc-500">AI severity</dt>
        <dd className="font-medium text-zinc-800 dark:text-zinc-200">Level {analysis.severity} / 5</dd>
      </dl>

      {analysis.hazards.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-zinc-500">Risks</p>
          <Chips items={analysis.hazards} tone="red" />
        </div>
      )}
      {analysis.affected.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-zinc-500">Who is affected</p>
          <Chips items={analysis.affected} tone="zinc" />
        </div>
      )}
      {analysis.suggested_action && (
        <p className="text-xs text-zinc-700 dark:text-zinc-300">
          <span className="font-semibold">Suggested fix: </span>
          {analysis.suggested_action}
        </p>
      )}
      {!compact && analysis.detected_objects.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-zinc-500">Seen in photo</p>
          <Chips items={analysis.detected_objects} tone="teal" />
        </div>
      )}
      {hint && <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">📷 {hint}</p>}
      {analysis.people_or_plates_visible && (
        <p className="text-[11px] text-zinc-500">🔒 Faces or number plates may be visible in this photo.</p>
      )}
      {model && !compact && <p className="text-[10px] text-zinc-400">Model: {model}</p>}
    </section>
  );
}

const VERDICT_STYLE: Record<AIVerification['verdict'], { label: string; cls: string; icon: string }> = {
  fixed: { label: 'AI check: looks fixed', icon: '✅', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300' },
  partially_fixed: { label: 'AI check: partially fixed', icon: '🟡', cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300' },
  not_fixed: { label: 'AI check: problem still visible', icon: '⚠️', cls: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300' },
  unclear: { label: 'AI check: unclear', icon: '❔', cls: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' },
};

/** Badge showing the AI before/after comparison of a repair. */
export function AIVerificationBadge({ verification }: { verification: AIVerification }) {
  const style = VERDICT_STYLE[verification.verdict] ?? VERDICT_STYLE.unclear;
  return (
    <div className={`mt-2 space-y-1 rounded-lg border px-2.5 py-2 text-[11px] ${style.cls}`}>
      <p className="font-semibold">
        {style.icon} {style.label} · {Math.round(verification.confidence * 100)}%
      </p>
      {!verification.same_location && <p>The after-photo may not show the same place.</p>}
      {verification.summary && <p className="opacity-90">{verification.summary}</p>}
      {verification.remaining_issues.length > 0 && <p>Still visible: {verification.remaining_issues.join(', ')}</p>}
    </div>
  );
}
