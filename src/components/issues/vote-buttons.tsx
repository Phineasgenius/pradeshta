'use client';

import { useState } from 'react';
import { useTranslation } from '@/lib/i18n/context';

interface VoteButtonsProps {
  issueId: string;
  upvotes: number;
  downvotes: number;
  userVote?: 1 | -1 | null;
}

export function VoteButtons({ issueId, upvotes, downvotes, userVote: initialVote }: VoteButtonsProps) {
  const { t } = useTranslation();
  const [userVote, setUserVote] = useState(initialVote ?? null);
  const [counts, setCounts] = useState({ up: upvotes, down: downvotes });

  const vote = async (value: 1 | -1) => {
    try {
      if (userVote === value) {
        // Toggle off - unvote
        const res = await fetch(`/api/issues/${issueId}/vote`, {
          method: 'DELETE',
        });
        if (res.ok) {
          setUserVote(null);
          setCounts((prev) => ({
            up: value === 1 ? Math.max(0, prev.up - 1) : prev.up,
            down: value === -1 ? Math.max(0, prev.down - 1) : prev.down,
          }));
        }
      } else {
        const res = await fetch(`/api/issues/${issueId}/vote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value }),
        });

        if (res.ok) {
          const oldVote = userVote;
          setUserVote(value);
          setCounts((prev) => ({
            up: value === 1 ? prev.up + 1 : oldVote === 1 ? prev.up - 1 : prev.up,
            down: value === -1 ? prev.down + 1 : oldVote === -1 ? prev.down - 1 : prev.down,
          }));
        }
      }
    } catch (err) {
      console.error('Vote error:', err);
    }
  };

  const base = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition';
  const idle = 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800';

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => vote(1)}
        aria-label={t('issues.upvote', 'Upvote')}
        className={`${base} ${userVote === 1 ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900' : idle}`}
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
        </svg>
        {counts.up}
      </button>
      <button
        onClick={() => vote(-1)}
        aria-label={t('issues.downvote', 'Downvote')}
        className={`${base} ${userVote === -1 ? 'border-red-600 bg-red-600 text-white' : idle}`}
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
        {counts.down}
      </button>
    </div>
  );
}
