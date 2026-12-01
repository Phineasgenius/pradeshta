'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureUser } from '@/lib/supabase/ensure-user';
import { currentPushSubscription, enablePush, pushSupported } from '@/lib/push/client';
import { useToast } from '@/components/ui/toast';

/** "Follow / get updates" for an issue, with one-tap push enable. */
export function FollowButton({ issueId, reportCount }: { issueId: string; reportCount?: number }) {
  const { addToast } = useToast();
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [pushOn, setPushOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/issues/${issueId}/follow`)
      .then((r) => r.json())
      .then((d) => {
        setFollowing(!!d.following);
        setFollowers(d.followers ?? 0);
      })
      .catch(() => {});
    currentPushSubscription().then((s) => setPushOn(!!s)).catch(() => {});
  }, [issueId]);

  const toggle = async () => {
    setBusy(true);
    try {
      await ensureUser(createClient());
      const res = await fetch(`/api/issues/${issueId}/follow`, { method: following ? 'DELETE' : 'POST' });
      if (!res.ok) throw new Error('Could not update');
      const now = !following;
      setFollowing(now);
      setFollowers((n) => n + (now ? 1 : -1));
      if (now && !pushOn && pushSupported()) {
        const r = await enablePush(false);
        setPushOn(r.ok);
        addToast(r.ok ? 'Following: you will get push + in-app updates' : `Following (in-app updates). ${r.reason ?? ''}`, 'success');
      } else {
        addToast(now ? 'Following this issue' : 'Unfollowed', 'success');
      }
    } catch {
      addToast('Could not update follow status', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={toggle}
        disabled={busy}
        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
          following
            ? 'border border-teal-600 text-teal-700 dark:text-teal-300'
            : 'bg-teal-600 text-white hover:bg-teal-700'
        }`}
      >
        {following ? '🔔 Following' : '🔔 Get updates'}
      </button>
      <span className="text-[11px] text-zinc-500">
        {followers} following{reportCount && reportCount > 1 ? ` · reported by ${reportCount} citizens` : ''}
      </span>
    </div>
  );
}
