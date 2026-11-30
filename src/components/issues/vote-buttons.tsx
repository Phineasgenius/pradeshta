'use client';

import { useState } from 'react';

interface VoteButtonsProps {
  issueId: string;
  upvotes: number;
  downvotes: number;
  userVote?: 1 | -1 | null;
}

export function VoteButtons({ issueId, upvotes, downvotes, userVote: initialVote }: VoteButtonsProps) {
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

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => vote(1)}
        className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm transition ${
          userVote === 1
            ? 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400'
            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
        }`}
      >
        👍 {counts.up}
      </button>
      <button
        onClick={() => vote(-1)}
        className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm transition ${
          userVote === -1
            ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
        }`}
      >
        👎 {counts.down}
      </button>
    </div>
  );
}
