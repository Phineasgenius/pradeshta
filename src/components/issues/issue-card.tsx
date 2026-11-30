'use client';

import Link from 'next/link';
import { useLabels } from '@/lib/i18n/labels';
import { useTranslation } from '@/lib/i18n/context';
import { STATUS_COLORS, getSeverityStyle, TIMEFRAME_LABELS } from '@/lib/status';
import type { Issue } from '@/types';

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
        className={`flex gap-3.5 rounded-2xl border ${sev.borderColor} bg-white dark:bg-zinc-900 p-3 transition-all duration-200 hover:shadow-md hover:border-zinc-400 dark:hover:border-zinc-600 relative overflow-hidden`}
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
          <div className="h-20 w-20 sm:h-[88px] sm:w-[88px] flex-shrink-0 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 text-xs">
            No photo
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {L.category(issue.category)}
              </h3>
              {/* Severity Badge */}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${sev.bgColor} ${sev.textColor} ${
                  issue.severity >= 5 ? 'animate-pulse' : ''
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: sev.color }} />
                Sev {issue.severity}: {sev.label}
              </span>
            </div>

            <span className="flex flex-shrink-0 items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLORS[issue.status] ?? '#a1a1aa' }} />
              {L.status(issue.status)}
            </span>
          </div>

          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-zinc-600 dark:text-zinc-400">
            {issue.description}
          </p>

          <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-[11px] text-zinc-400 dark:text-zinc-500">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1 font-medium">
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                </svg>
                {net}
              </span>
              <span>{L.timeAgo(issue.created_at)}</span>
              {overdue && (
                <span className="font-semibold text-red-600 dark:text-red-400">
                  {t('issues.overdue', 'Overdue')}
                </span>
              )}
            </div>

            {/* Expected turnaround badge */}
            {timeframe && (
              <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                ⏱️ {timeframe.badge}
              </span>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
