'use client';

import Link from 'next/link';
import { useTranslation } from '@/lib/i18n/context';
import { IssueCard } from '@/components/issues/issue-card';
import type { Issue } from '@/types';

interface MyReportsViewProps {
  user: { id: string; email?: string } | null;
  issues: Issue[];
}

export function MyReportsView({ user, issues }: MyReportsViewProps) {
  const { t } = useTranslation();

  if (!user) {
    return (
      <div className="p-4 max-w-md mx-auto text-center py-16 space-y-4">
        <span className="text-4xl">🔐</span>
        <h1 className="text-xl font-bold">{t('myReports.signInRequired', 'Sign In Required')}</h1>
        <p className="text-xs text-zinc-500">
          {t('myReports.signInRequiredDesc', 'Sign in with your account or guest profile to view and track your reported issues.')}
        </p>
        <Link
          href="/login"
          className="inline-block rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-700 transition"
        >
          {t('nav.signIn', 'Sign In')}
        </Link>
      </div>
    );
  }

  const resolvedCount = issues.filter((i) => i.status === 'resolved').length;
  const pendingCount = issues.filter((i) => i.status !== 'resolved').length;

  return (
    <div className="p-4 space-y-5 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {t('myReports.title', 'My Reports')}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t('myReports.subtitle', 'Track progress and community confirmations on issues you reported')}
          </p>
        </div>
        <Link
          href="/report"
          className="rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold px-3.5 py-2 shadow-sm transition"
        >
          {t('myReports.newReport', '+ New Report')}
        </Link>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3 text-center">
          <p className="text-xl font-bold text-cyan-600">{issues.length}</p>
          <p className="text-[11px] text-zinc-500">{t('myReports.totalFiled', 'Total Filed')}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3 text-center">
          <p className="text-xl font-bold text-yellow-600">{pendingCount}</p>
          <p className="text-[11px] text-zinc-500">{t('myReports.pending', 'Pending')}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3 text-center">
          <p className="text-xl font-bold text-green-600">{resolvedCount}</p>
          <p className="text-[11px] text-zinc-500">{t('myReports.resolved', 'Resolved')}</p>
        </div>
      </div>

      {/* Issues list */}
      {issues.length > 0 ? (
        <div className="space-y-3">
          {issues.map((issue) => (
            <IssueCard key={issue.id} issue={issue} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-12 text-center space-y-3">
          <span className="text-3xl">📋</span>
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            {t('myReports.noReports', "You haven't reported any issues yet.")}
          </p>
          <Link
            href="/report"
            className="inline-flex items-center rounded-xl bg-cyan-600 text-white px-4 py-2 text-xs font-medium hover:bg-cyan-700 transition"
          >
            {t('myReports.reportFirst', 'Report Your First Issue (+10 pts)')}
          </Link>
        </div>
      )}
    </div>
  );
}
