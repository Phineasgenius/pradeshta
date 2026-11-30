import Link from 'next/link';
import { IssueMap } from '@/components/map/issue-map';
import { IssueCard } from '@/components/issues/issue-card';
import { createClient } from '@/lib/supabase/server';
import type { IssueRanked } from '@/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // TODO (Step 7): trigger the lazy sweep here via after()
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('issues_ranked')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  const issues = (data ?? []) as IssueRanked[];
  // TODO (Step 8): filter by the user's location. For now: highest priority first.
  const feed = [...issues].sort((a, b) => b.priority_score - a.priority_score).slice(0, 6);

  return (
    <div className="px-4 pt-4 space-y-6">
      {/* Map Hero */}
      <section className="relative h-[46vh] min-h-[300px] md:h-[52vh] rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <IssueMap issues={issues} />
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[400] flex justify-center px-4">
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
            <h1 className="text-lg font-semibold tracking-tight">Nearby Issues</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Live civic reports, highest priority first
            </p>
          </div>
          <Link
            href="/feed"
            className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
          >
            View all →
          </Link>
        </div>

        {error && (
          <p className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
            Could not load issues: {error.message}
          </p>
        )}

        {feed.length > 0 ? (
          <div className="space-y-3">
            {feed.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </div>
        ) : (
          !error && (
            <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-8 text-center space-y-3">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No issues reported yet.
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
