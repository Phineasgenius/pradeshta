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
    <div className="space-y-8 px-4 pt-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 md:text-2xl">
            {t('home.title', 'Civic issue map')}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {t('home.subtitle', 'Live reports from your city')}
          </p>
        </div>
        <span className="hidden items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
          {t('home.live', 'Live')}
        </span>
      </div>

      <section className="relative isolate z-0 h-[46vh] min-h-[300px] overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 md:h-[52vh]">
        <IssueMap issues={issues} />
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
          <Link
            href="/report"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-lg transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {t('home.reportIssue', 'Report an issue')}
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              {t('home.nearby', 'Priority issues')}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t('home.nearbySub', 'Ranked by severity, votes and age')}
            </p>
          </div>
          <Link href="/feed" className="text-sm font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-zinc-100">
            {t('home.viewAll', 'View all')} →
          </Link>
        </div>

        {errorMsg && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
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
            <div className="space-y-3 rounded-xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{t('home.empty', 'No issues reported yet.')}</p>
              <Link
                href="/report"
                className="inline-flex items-center rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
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
