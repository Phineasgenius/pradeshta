'use client';

import Link from 'next/link';
import { useLabels } from '@/lib/i18n/labels';
import { useTranslation } from '@/lib/i18n/context';
import { STATUS_COLORS, getSeverityStyle, TIMEFRAME_LABELS } from '@/lib/status';
import type { Issue, IssueRanked } from '@/types';
import { PriorityBadge } from '@/components/ui/priority-badge';

interface IssueCardProps {
  issue: Issue;
}

export function IssueCard({ issue }: IssueCardProps) {
  const L = useLabels();
  const { t } = useTranslation();
  const overdue = Boolean((issue as { is_overdue?: boolean }).is_overdue);
  const net = (issue.upvotes ?? 0) - (issue.downvotes ?? 0);
  const sev = getSeverityStyle(issue.severity);
  const timeframe = issue.expected_timeframe ? TIMEFRAME_LABELS[issue.expected_timeframe] : null;

  return (
    <Link href={`/issues/${issue.id}`} className="block group">
      <article
        className={`flex gap-3 rounded-2xl border ${sev.borderColor} bg-white dark:bg-zinc-900 pl-3.5 pr-3 py-3 transition-all duration-200 hover:shadow-md hover:border-zinc-400 dark:hover:border-zinc-600 active:scale-[0.99] relative overflow-hidden`}
      >
        {/* Left vertical severity color accent bar */}
        <div
          className="absolute left-0 top-0 bottom-0 w-1.5"
          style={{ backgroundColor: sev.color }}
        />

        {issue.photo_url ? (
          <img
            src={issue.photo_url}
            alt={L.category(issue.category)}
            className="h-20 w-20 sm:h-[88px] sm:w-[88px] flex-shrink-0 rounded-xl object-cover bg-zinc-100 dark:bg-zinc-800"
          />
        ) : (
          <div className="h-20 w-20 sm:h-[88px] sm:w-[88px] flex-shrink-0 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 text-[11px]">
            No photo
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            {/* Row 1: Category title + Status */}
            <div className="flex items-start justify-between gap-2">
              <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {L.category(issue.category)}
              </h3>
              <span className="flex flex-shrink-0 items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLORS[issue.status] ?? '#a1a1aa' }} />
                {L.status(issue.status)}
              </span>
            </div>

            {/* Row 2: Priority + Severity + Timeframe badges */}
            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
              {issue.status !== 'resolved' && <PriorityBadge band={(issue as Partial<IssueRanked>).priority_band} />}
              {(issue.report_count ?? 1) > 1 && (
                <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
                  👥 {issue.report_count}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${sev.bgColor} ${sev.textColor} ${
                  issue.severity >= 5 ? 'animate-pulse' : ''
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: sev.color }} />
                Sev {issue.severity}: {sev.label}
              </span>

              {timeframe && (
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                  ⏱️ {timeframe.badge}
                </span>
              )}
            </div>

            {/* Row 3: Description */}
            <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-zinc-600 dark:text-zinc-400">
              {issue.description}
            </p>
          </div>

          {/* Row 4: Votes + Time + Overdue */}
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-zinc-400 dark:text-zinc-500">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-600 dark:text-zinc-300">
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                </svg>
                {net}
              </span>
              <span className="truncate">{L.timeAgo(issue.created_at)}</span>
            </div>

            {overdue && (
              <span className="shrink-0 font-bold text-red-600 dark:text-red-400">
                {t('issues.overdue', 'Overdue')}
              </span>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
