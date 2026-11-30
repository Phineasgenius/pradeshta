'use client';

import { useState, useEffect, useCallback } from 'react';
import { IssueCard } from '@/components/issues/issue-card';
import { useTranslation } from '@/lib/i18n/context';
import type { IssueRanked } from '@/types';

export default function FeedPage() {
  const { t } = useTranslation();

  const [issues, setIssues] = useState<IssueRanked[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState<'priority' | 'newest' | 'votes'>('priority');

  const statusFilters = [
    { label: t('feed.all', 'All'), value: 'all' },
    { label: t('feed.open', 'Open'), value: 'reported' },
    { label: t('feed.assigned', 'Assigned'), value: 'assigned' },
    { label: t('feed.inProgress', 'In Progress'), value: 'in_progress' },
    { label: t('feed.needsVerification', 'Needs Verification'), value: 'pending_verification' },
    { label: t('feed.resolved', 'Resolved'), value: 'resolved' },
  ];

  const fetchIssues = useCallback(
    async (pageToLoad: number, append: boolean = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const params = new URLSearchParams({
          page: pageToLoad.toString(),
          limit: '20',
        });
        if (selectedStatus !== 'all') params.set('status', selectedStatus);
        if (selectedCategory !== 'all') params.set('category', selectedCategory);

        const res = await fetch(`/api/issues?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          const newIssues: IssueRanked[] = data.issues || [];
          setIssues((prev) => (append ? [...prev, ...newIssues] : newIssues));
          setHasMore(Boolean(data.hasMore));
          setPage(pageToLoad);
        }
      } catch (err) {
        console.error('Failed to load feed issues:', err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [selectedStatus, selectedCategory]
  );

  // Reload issues when filter selection changes
  useEffect(() => {
    fetchIssues(1, false);
  }, [fetchIssues]);

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      fetchIssues(page + 1, true);
    }
  };

  const categories = Array.from(
    new Set(issues.map((i) => i.category).filter(Boolean) as string[])
  );

  const sortedIssues = [...issues].sort((a, b) => {
    if (sortBy === 'priority') return (b.priority_score || 0) - (a.priority_score || 0);
    if (sortBy === 'votes') return (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes);
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <div className="p-4 space-y-4 max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          {t('feed.title', 'Community Issue Feed')}
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {t('feed.subtitle', 'Explore civic issues filed by citizens, sort by urgency, and upvote fixes.')}
        </p>
      </div>

      {/* Filter and Sort Bar */}
      <div className="space-y-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3 shadow-sm">
        {/* Status Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {statusFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => setSelectedStatus(f.value)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                selectedStatus === f.value
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Category & Sort controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-100 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-zinc-500">{t('feed.category', 'Category:')}</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none"
            >
              <option value="all">{t('feed.allCategories', 'All Categories')}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-zinc-500">{t('feed.sortBy', 'Sort by:')}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none"
            >
              <option value="priority">{t('feed.priorityScore', 'Priority Score')}</option>
              <option value="votes">{t('feed.netVotes', 'Net Upvotes')}</option>
              <option value="newest">{t('feed.mostRecent', 'Most Recent')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Issues list */}
      {loading ? (
        <div className="py-16 text-center">
          <div className="animate-spin h-8 w-8 border-3 border-cyan-600 border-t-transparent rounded-full mx-auto" />
          <p className="mt-3 text-xs text-zinc-500">
            {t('feed.loading', 'Loading issues...')}
          </p>
        </div>
      ) : sortedIssues.length > 0 ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sortedIssues.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </div>

          {hasMore && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="inline-flex items-center justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-cyan-500 transition disabled:opacity-50"
              >
                {loadingMore
                  ? t('feed.loading', 'Loading issues...')
                  : t('feed.loadMore', 'Load More Issues')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-12 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {t('feed.noIssues', 'No matching issues found')}
          </p>
          <p className="text-xs text-zinc-400">
            {t('feed.noIssuesDesc', 'Try adjusting your category or status filters to see more results.')}
          </p>
        </div>
      )}
    </div>
  );
}
