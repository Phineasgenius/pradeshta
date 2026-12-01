'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { currentPushSubscription, disablePush, enablePush, pushSupported } from '@/lib/push/client';
import { useToast } from '@/components/ui/toast';

interface Notice {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  url: string | null;
  read_at: string | null;
  created_at: string;
}

const ICON: Record<string, string> = {
  status: '🔄',
  official_reply: '🏛️',
  comment: '💬',
  duplicate: '👥',
  escalation: '⏰',
};

export function NotificationsView() {
  const { addToast } = useToast();
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [pushOn, setPushOn] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    setSupported(pushSupported());
    currentPushSubscription().then((s) => setPushOn(!!s)).catch(() => {});
    fetch('/api/notifications', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setItems(d.notifications || []))
      .finally(() => setLoading(false));
    // mark all read after opening
    const t = setTimeout(() => {
      fetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(() =>
        window.dispatchEvent(new Event('pradeshta:notifications-read'))
      );
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  const togglePush = async () => {
    if (pushOn) {
      await disablePush();
      setPushOn(false);
      addToast('Push notifications turned off on this device', 'success');
      return;
    }
    const r = await enablePush(true);
    setPushOn(r.ok);
    addToast(r.ok ? 'Push notifications enabled. A test notification was sent.' : r.reason || 'Could not enable push', r.ok ? 'success' : 'error');
  };

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Notifications</h1>
        {supported && (
          <button
            onClick={togglePush}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              pushOn ? 'border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300' : 'bg-teal-600 text-white hover:bg-teal-700'
            }`}
          >
            {pushOn ? 'Turn off push' : '🔔 Enable push'}
          </button>
        )}
      </div>
      <p className="text-xs text-zinc-500">
        You get updates for issues you reported or follow: status changes, official replies, escalations and more reports of the same problem.
      </p>

      {loading && <p className="py-10 text-center text-sm text-zinc-400">Loading…</p>}
      {!loading && items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
          No notifications yet. <Link href="/report" className="font-semibold text-teal-600">Report an issue</Link> or follow one from the feed.
        </div>
      )}
      <ul className="space-y-2">
        {items.map((n) => (
          <li key={n.id}>
            <Link
              href={n.url || '#'}
              className={`flex gap-3 rounded-xl border p-3 transition hover:border-teal-400 ${
                n.read_at
                  ? 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
                  : 'border-teal-200 bg-teal-50/60 dark:border-teal-900 dark:bg-teal-950/20'
              }`}
            >
              <span className="text-lg" aria-hidden>
                {ICON[n.kind] ?? '🔔'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{n.title}</p>
                {n.body && <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">{n.body}</p>}
                <p className="mt-0.5 text-[10px] text-zinc-400">{new Date(n.created_at).toLocaleString('en-IN')}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
