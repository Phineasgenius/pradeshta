import Link from 'next/link';
import { IssueMap } from '@/components/map/issue-map';
import { IssueCard } from '@/components/issues/issue-card';
import { createClient } from '@/lib/supabase/server';
import { triggerSweep } from '@/lib/lazy/sweep';
import type { IssueRanked } from '@/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();

  // Trigger background sweep (non-blocking)
  triggerSweep().catch(console.error);

  let issues: IssueRanked[] = [];
  let errorMsg: string | null = null;
  try {
    const { data, error } = await supabase
      .from('issues_ranked')
      .select('*')
      .order('priority_score', { ascending: false })
      .limit(50);

    if (error) {
      errorMsg = error.message;
    } else if (data) {
      issues = data as IssueRanked[];
    }
  } catch (err: any) {
    console.warn('Failed to fetch home issues:', err);
    errorMsg = err?.message || 'Failed to fetch issues';
  }

  const feed = issues.slice(0, 6);

  return (
    <div className="px-4 pt-4 space-y-6">
      {/* Page Title & Status Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Civic Issue Map
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Interactive map of citizen-reported civic infrastructure issues
          </p>
        </div>
        <div className="hidden sm:inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Live Bengaluru Map
        </div>
      </div>

      {/* Map Hero */}
      <section className="relative isolate z-0 h-[46vh] min-h-[300px] md:h-[52vh] rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <IssueMap issues={issues} />
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
          <Link
            href="/report"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-cyan-600 hover:bg-cyan-700 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-cyan-600/25 transition"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Report an Issue
          </Link>
        </div>
      </section>

      {/* Nearby Issues Feed */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Nearby & Priority Issues</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Live reports prioritized by severity, votes, and community urgency
            </p>
          </div>
          <Link
            href="/feed"
            className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
          >
            View all →
          </Link>
        </div>

        {errorMsg && (
          <p className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
            Could not load issues: {errorMsg}
          </p>
        )}

        {feed.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {feed.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </div>
        ) : (
          !errorMsg && (
            <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-8 text-center space-y-3">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No issues reported nearby yet.
              </p>
              <Link
                href="/report"
                className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-cyan-500/50 transition"
              >
                Be the first to report one
              </Link>
            </div>
          )
        )}
      </section>
    </div>
  );
}
