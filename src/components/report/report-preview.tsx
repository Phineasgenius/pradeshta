'use client';

import { useEffect, useState } from 'react';
import { CATEGORIES } from '@/lib/categories';
import type { LatLng, Department } from '@/types';
import { useTranslation } from '@/lib/i18n/context';
import { useLabels } from '@/lib/i18n/labels';
import { VoiceInput } from '@/components/report/voice-input';
import { SEVERITY_CONFIG, TIMEFRAME_LABELS } from '@/lib/status';
import { createClient } from '@/lib/supabase/client';
import { AIInsights } from '@/components/ai/ai-insights';
import type { AIAnalysis } from '@/types';

export interface ReportDraft {
  category: string;
  severity: number;
  description: string;
  expectedTimeframe: string;
  secondaryDepartmentId?: string;
}

interface ReportPreviewProps {
  photoUrl: string;
  position: LatLng | null;
  draft: ReportDraft;
  onChange: (changes: Partial<ReportDraft>) => void;
  notice?: string | null;
  blocked?: boolean;
  fallback?: boolean;
  analysis?: AIAnalysis | null;
  aiModel?: string | null;
  submitting?: boolean;
  onSubmit: () => void;
  onRetake: () => void;
}

const SEVERITY_BUTTON_STYLES: Record<number, { active: string; inactive: string }> = {
  1: {
    active: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    inactive: 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500',
  },
  2: {
    active: 'bg-sky-600 text-white border-sky-600 shadow-sm',
    inactive: 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-sky-500',
  },
  3: {
    active: 'bg-amber-600 text-white border-amber-600 shadow-sm',
    inactive: 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-amber-500',
  },
  4: {
    active: 'bg-orange-600 text-white border-orange-600 shadow-sm',
    inactive: 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-orange-500',
  },
  5: {
    active: 'bg-red-600 text-white border-red-600 shadow-sm animate-pulse',
    inactive: 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-red-500',
  },
};

export function ReportPreview({
  photoUrl,
  position,
  draft,
  onChange,
  notice,
  blocked,
  fallback,
  analysis,
  aiModel,
  submitting,
  onSubmit,
  onRetake,
}: ReportPreviewProps) {
  const { t } = useTranslation();
  const L = useLabels();
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from('departments')
      .select('id, name')
      .then(({ data }) => {
        if (data) setDepartments(data as Array<{ id: string; name: string }>);
      });
  }, []);

  const canSubmit = !blocked && !submitting && draft.description.trim().length > 0;

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
        <img src={photoUrl} alt="Issue" className="w-full object-cover aspect-[4/3]" />
      </div>

      {blocked && (
        <p className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-200">
          {t('report.notCivic', "This doesn't look like a real civic issue photo. Please retake it at the location of the problem.")}
        </p>
      )}

      {blocked && analysis?.rejection_reason && (
        <p className="-mt-2 px-1 text-xs text-amber-700 dark:text-amber-300">{analysis.rejection_reason}</p>
      )}

      {analysis && !blocked && <AIInsights analysis={analysis} model={aiModel} compact />}

      {fallback && !blocked && (
        <p className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-3 text-xs text-zinc-600 dark:text-zinc-400">
          {t('report.fallbackNotice', "Automatic analysis isn't available right now. Please choose the category and describe the issue.")}
        </p>
      )}

      {notice && (
        <p className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300 font-medium">
          {notice}
        </p>
      )}

      {/* Category selector color-coded by severity */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            {t('report.category', 'Category')}
          </label>
          {(() => {
            const catSev = CATEGORIES.find((c) => c.value === draft.category)?.defaultSeverity || draft.severity || 3;
            const style = SEVERITY_CONFIG[catSev] || SEVERITY_CONFIG[3];
            return (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${style.bgColor} ${style.textColor} ${style.borderColor}`}
              >
                <span className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ backgroundColor: style.color }} />
                Level {catSev}: {style.label}
              </span>
            );
          })()}
        </div>
        <div className="relative">
          <select
            value={draft.category}
            onChange={(e) => {
              const newCat = e.target.value;
              const autoSev = CATEGORIES.find((c) => c.value === newCat)?.defaultSeverity || 3;
              onChange({ category: newCat, severity: autoSev });
            }}
            style={{
              borderColor: SEVERITY_CONFIG[CATEGORIES.find((c) => c.value === draft.category)?.defaultSeverity || 3]?.color,
            }}
            className="w-full rounded-xl border-2 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-sm transition-colors"
          >
            <optgroup label="🔴 Critical / Urgent (Level 5)">
              {CATEGORIES.filter((c) => c.defaultSeverity === 5).map((c) => (
                <option key={c.value} value={c.value}>
                  🔴 Critical (L5) · {L.category(c.value)}
                </option>
              ))}
            </optgroup>
            <optgroup label="🟠 Severe Hazards (Level 4)">
              {CATEGORIES.filter((c) => c.defaultSeverity === 4).map((c) => (
                <option key={c.value} value={c.value}>
                  🟠 Severe (L4) · {L.category(c.value)}
                </option>
              ))}
            </optgroup>
            <optgroup label="🟡 Moderate Issues (Level 3)">
              {CATEGORIES.filter((c) => c.defaultSeverity === 3).map((c) => (
                <option key={c.value} value={c.value}>
                  🟡 Moderate (L3) · {L.category(c.value)}
                </option>
              ))}
            </optgroup>
            <optgroup label="🔵 Minor Disruptions (Level 2)">
              {CATEGORIES.filter((c) => c.defaultSeverity === 2).map((c) => (
                <option key={c.value} value={c.value}>
                  🔵 Minor (L2) · {L.category(c.value)}
                </option>
              ))}
            </optgroup>
            <optgroup label="🟢 Low Impact Maintenance (Level 1)">
              {CATEGORIES.filter((c) => c.defaultSeverity === 1).map((c) => (
                <option key={c.value} value={c.value}>
                  🟢 Low Impact (L1) · {L.category(c.value)}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Severity Color-Coded Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            {t('report.severity', 'Severity Level')}
          </label>
          <span className="text-xs font-bold" style={{ color: SEVERITY_CONFIG[draft.severity]?.color }}>
            Level {draft.severity}: {SEVERITY_CONFIG[draft.severity]?.label}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((value) => {
            const active = draft.severity === value;
            const btnStyle = SEVERITY_BUTTON_STYLES[value];
            return (
              <button
                key={value}
                type="button"
                onClick={() => onChange({ severity: value })}
                className={`rounded-xl border px-1 py-2.5 text-xs font-bold transition-all duration-150 ${
                  active ? btnStyle.active : btnStyle.inactive
                }`}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>

      {/* Citizen Expected Resolution Timeframe */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Citizen Expected Resolution Timeframe
          </label>
          <span className="text-[11px] text-zinc-400">Govt turnaround expectation</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(TIMEFRAME_LABELS).map(([key, val]) => {
            const active = (draft.expectedTimeframe || '3d') === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChange({ expectedTimeframe: key })}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold transition-all duration-150 ${
                  active
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 ring-2 ring-teal-500/20'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 hover:border-zinc-300'
                }`}
              >
                <span>⏱️ {val.badge}</span>
                {active && <span className="text-teal-600 dark:text-teal-400">✓</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Co-responsible / Secondary Department Selection */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Co-Responsible Department (Optional)
          </label>
          <span className="text-[11px] text-zinc-400">Informs multiple agencies</span>
        </div>
        <select
          value={draft.secondaryDepartmentId || ''}
          onChange={(e) => onChange({ secondaryDepartmentId: e.target.value || undefined })}
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 text-zinc-700 dark:text-zinc-200"
        >
          <option value="">None (Single department responsibility)</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {/* Description with Voice Input */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            {t('report.description', 'Description')}
          </label>
          <VoiceInput
            onTranscript={(text) =>
              onChange({ description: (draft.description ? draft.description.trim() + ' ' : '') + text })
            }
          />
        </div>
        <textarea
          value={draft.description}
          onChange={(e) => onChange({ description: e.target.value })}
          rows={3}
          maxLength={1000}
          placeholder={t('report.describeIssue', 'Describe what needs fixing, landmark, or hazard details…')}
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      <p className="text-xs text-zinc-500 flex items-center gap-1">
        <span>📍</span>
        {position
          ? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`
          : t('report.locationUnavailable', 'Location not available yet')}
      </p>

      {/* Buttons */}
      <div className="flex gap-3 pt-1">
        <button
          onClick={onRetake}
          disabled={submitting}
          className="flex-1 rounded-full border border-zinc-300 dark:border-zinc-700 px-4 py-2.5 text-sm font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-all duration-200"
        >
          {t('report.retake', 'Retake')}
        </button>
        <button
          onClick={onSubmit}
          disabled={!canSubmit}
          className="flex-1 rounded-full bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 disabled:opacity-40 text-white dark:text-zinc-950 px-4 py-2.5 text-sm font-semibold shadow-md shadow-teal-600/20 transition-all duration-200 active:scale-[0.98]"
        >
          {submitting ? t('report.submitting', 'Submitting…') : t('report.submit', 'Submit Report')}
        </button>
      </div>
    </div>
  );
}
