'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { IssueCard } from '@/components/issues/issue-card';
import { CATEGORIES } from '@/lib/categories';
import { useTranslation } from '@/lib/i18n/context';
import type { IssueRanked } from '@/types';

export default function FeedPage() {
  const { t } = useTranslation();

  const [issues, setIssues] = useState<IssueRanked[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState<'priority' | 'newest' | 'votes'>('priority');
  const [searchQuery, setSearchQuery] = useState('');

  const statusFilters = [
    { label: t('feed.all', 'All'), value: 'all' },
    { label: t('feed.open', 'Open'), value: 'reported' },
    { label: t('feed.assigned', 'Assigned'), value: 'assigned' },
    { label: t('feed.inProgress', 'In Progress'), value: 'in_progress' },
    { label: t('feed.needsVerification', 'Verify'), value: 'pending_verification' },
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
          setTotalCount(data.totalCount ?? newIssues.length);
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

  useEffect(() => {
    fetchIssues(1, false);
  }, [fetchIssues]);

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      fetchIssues(page + 1, true);
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? issues.filter(
          (i) =>
            i.description?.toLowerCase().includes(q) ||
            i.category?.toLowerCase().includes(q) ||
            i.address?.toLowerCase().includes(q)
        )
      : issues;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'priority') return (b.priority_score || 0) - (a.priority_score || 0);
      if (sortBy === 'votes') return (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [issues, searchQuery, sortBy]);

  return (
    <div className="px-3 sm:px-4 pt-3 sm:pt-4 pb-6 space-y-3.5 max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
              {t('feed.title', 'Community Issue Feed')}
            </h1>
            {!loading && (
              <span className="shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                {totalCount}
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
            {t('feed.subtitle', 'Explore civic issues, sort by urgency, and upvote fixes.')}
          </p>
        </div>

        <Link
          href="/stats"
          className="shrink-0 inline-flex items-center gap-1 rounded-full border border-teal-200 dark:border-teal-800/70 bg-teal-50/70 dark:bg-teal-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50 transition"
        >
          <span>🏆</span>
          <span className="hidden xs:inline">Leaderboard</span>
          <span className="xs:hidden">Stats</span>
        </Link>
      </div>

      {/* Mobile-First Filter & Search Card */}
      <div className="space-y-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-2.5 sm:p-3 shadow-sm">
        {/* Search bar */}
        <div className="relative">
          <svg
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search issues, landmarks, categories..."
            className="w-full h-9 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-zinc-800/70 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
          />
        </div>

        {/* Status Pills - smooth horizontal scroll on phone */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 -mx-0.5 px-0.5 no-scrollbar">
          {statusFilters.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setSelectedStatus(f.value)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition active:scale-95 ${
                selectedStatus === f.value
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Category & Sort: clean 2-column grid on mobile */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div className="min-w-0">
            <label className="sr-only" htmlFor="feed-category">Category</label>
            <select
              id="feed-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full h-9 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 truncate"
            >
              <option value="all">{t('feed.allCategories', 'All Categories')}</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="sr-only" htmlFor="feed-sort">Sort by</label>
            <select
              id="feed-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'priority' | 'newest' | 'votes')}
              className="w-full h-9 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 truncate"
            >
              <option value="priority">{t('feed.priorityScore', 'Sort: Priority')}</option>
              <option value="votes">{t('feed.netVotes', 'Sort: Top Voted')}</option>
              <option value="newest">{t('feed.mostRecent', 'Sort: Most Recent')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Issues list */}
      {loading ? (
        <div className="py-14 text-center">
          <div className="animate-spin h-8 w-8 border-3 border-teal-600 border-t-transparent rounded-full mx-auto" />
          <p className="mt-3 text-xs text-zinc-500">
            {t('feed.loading', 'Loading issues...')}
          </p>
        </div>
      ) : filteredAndSorted.length > 0 ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
            {filteredAndSorted.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </div>

          {hasMore && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-teal-500 active:scale-[0.98] transition disabled:opacity-50"
              >
                {loadingMore
                  ? t('feed.loading', 'Loading issues...')
                  : t('feed.loadMore', 'Load More Issues')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-10 text-center space-y-3">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t('feed.empty', 'No issues match your current filters.')}
          </p>
          {(selectedStatus !== 'all' || selectedCategory !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedStatus('all');
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="inline-flex items-center rounded-full border border-zinc-300 dark:border-zinc-700 px-4 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              Reset filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
