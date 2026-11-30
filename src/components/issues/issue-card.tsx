'use client';

import Link from 'next/link';
import { useLabels } from '@/lib/i18n/labels';
import { useTranslation } from '@/lib/i18n/context';
import { STATUS_COLORS } from '@/lib/status';
import type { Issue } from '@/types';

interface IssueCardProps {
  issue: Issue;
}

export function IssueCard({ issue }: IssueCardProps) {
  const L = useLabels();
  const { t } = useTranslation();
  const overdue = Boolean((issue as { is_overdue?: boolean }).is_overdue);
  const net = (issue.upvotes ?? 0) - (issue.downvotes ?? 0);

  return (
    <Link href={`/issues/${issue.id}`} className="block">
      <article className="flex gap-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 transition hover:border-zinc-400 dark:hover:border-zinc-600">
        {issue.photo_url ? (
          <img
            src={issue.photo_url}
            alt={L.category(issue.category)}
            className="h-[84px] w-[84px] flex-shrink-0 rounded-lg object-cover bg-zinc-100 dark:bg-zinc-800"
          />
        ) : (
          <div className="h-[84px] w-[84px] flex-shrink-0 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              {L.category(issue.category)}
            </h3>
            <span className="flex flex-shrink-0 items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLORS[issue.status] ?? '#a1a1aa' }} />
              {L.status(issue.status)}
            </span>
          </div>

          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-zinc-600 dark:text-zinc-400">
            {issue.description}
          </p>

          <div className="mt-auto flex items-center gap-3 pt-2 text-[11px] text-zinc-400 dark:text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
              </svg>
              {net}
            </span>
            <span>{L.timeAgo(issue.created_at)}</span>
            {overdue && <span className="font-medium text-red-600 dark:text-red-400">{t('issues.overdue', 'Overdue')}</span>}
          </div>
        </div>
      </article>
    </Link>
  );
}
