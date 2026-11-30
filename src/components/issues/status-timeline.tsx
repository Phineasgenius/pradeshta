'use client';

import { useLabels } from '@/lib/i18n/labels';
import { useTranslation } from '@/lib/i18n/context';
import { STATUS_COLORS } from '@/lib/status';
import type { StatusHistoryEntry } from '@/types';
import { AIVerificationBadge } from '@/components/ai/ai-insights';

interface StatusTimelineProps {
  history: StatusHistoryEntry[];
}

export function StatusTimeline({ history }: StatusTimelineProps) {
  const L = useLabels();
  const { t, locale } = useTranslation();

  if (!history.length) {
    return <p className="text-sm text-zinc-500">{t('issue.noUpdates', 'No updates yet')}</p>;
  }

  return (
    <ol>
      {history.map((entry, i) => (
        <li key={entry.id} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className="mt-1.5 h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[entry.status] ?? '#a1a1aa' }} />
            {i < history.length - 1 && <span className="w-px flex-1 bg-zinc-200 dark:bg-zinc-800" />}
          </div>
          <div className="pb-5">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{L.status(entry.status)}</p>
            {entry.note && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{entry.note}</p>}
            {entry.after_photo_url && (
              <div className="mt-2">
                <span className="mb-1 block text-[11px] font-medium text-zinc-500">{t('issue.afterPhoto', 'Proof of resolution')}</span>
                <img
                  src={entry.after_photo_url}
                  alt={t('issue.afterPhoto', 'Proof of resolution')}
                  className="h-28 w-44 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700"
                />
              </div>
            )}
            {entry.ai_verification && <AIVerificationBadge verification={entry.ai_verification} />}
            <p className="mt-1 text-[11px] text-zinc-400">
              {new Date(entry.created_at).toLocaleString(locale)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
