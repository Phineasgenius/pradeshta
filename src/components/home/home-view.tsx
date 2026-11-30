'use client';

import Link from 'next/link';
import { IssueMap } from '@/components/map/issue-map';
import { IssueCard } from '@/components/issues/issue-card';
import { useTranslation } from '@/lib/i18n/context';
import type { IssueRanked } from '@/types';

export function HomeView({ issues, errorMsg }: { issues: IssueRanked[]; errorMsg: string | null }) {
  const { t } = useTranslation();
  const feed = issues.slice(0, 6);

  return (
    <div className="space-y-6 px-4 pt-4 flex-1 flex flex-col">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 md:text-2xl">
            {t('home.title', 'Civic Issue Map')}
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {t('home.subtitle', 'Live verified citizen reports & municipal tracking')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/stats"
            className="inline-flex items-center gap-1 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:border-teal-500 transition"
          >
            <span>🏆</span>
            <span className="hidden sm:inline">Leaderboard</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {t('home.live', 'Live Feed')}
          </span>
        </div>
      </div>

      <section className="relative isolate z-0 h-[48vh] min-h-[320px] overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm md:h-[54vh]">
        <IssueMap issues={issues} />
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
          <Link
            href="/report"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-teal-600/30 dark:shadow-teal-500/20 active:scale-95 transition-all duration-200"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            <span>{t('home.reportIssue', 'Report an Issue')}</span>
          </Link>
        </div>
      </section>

      <section className="space-y-3 pb-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('home.nearby', 'Priority Issues & Suggestions')}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t('home.nearbySub', 'Color-coded by severity, citizen urgency & community votes')}
            </p>
          </div>
          <Link
            href="/feed"
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1"
          >
            {t('home.viewAll', 'View all')} →
          </Link>
        </div>

        {errorMsg && (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {t('home.loadError', 'Could not load issues')}: {errorMsg}
          </p>
        )}

        {feed.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {feed.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </div>
        ) : (
          !errorMsg && (
            <div className="space-y-3 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center bg-white dark:bg-zinc-900/40">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t('home.empty', 'No civic issues reported yet.')}</p>
              <Link
                href="/report"
                className="inline-flex items-center rounded-full border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {t('home.first', 'Be the first to report one')}
              </Link>
            </div>
          )
        )}
      </section>
    </div>
  );
}
