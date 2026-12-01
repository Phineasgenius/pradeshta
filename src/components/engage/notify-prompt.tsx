'use client';

import { useEffect, useState } from 'react';
import { currentPushSubscription, enablePush, pushSupported } from '@/lib/push/client';

/** Shown after a report: one tap to get push updates for it. */
export function NotifyPrompt() {
  const [state, setState] = useState<'hidden' | 'ask' | 'busy' | 'on' | 'error'>('hidden');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!pushSupported() || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return;
    currentPushSubscription().then((s) => setState(s ? 'hidden' : 'ask')).catch(() => {});
  }, []);

  if (state === 'hidden') return null;
  if (state === 'on') return <p className="text-xs font-medium text-emerald-600">🔔 Push updates are on for this device.</p>;

  return (
    <div className="rounded-xl bg-teal-50 p-3 text-left dark:bg-teal-950/30">
      <p className="text-xs font-semibold text-teal-800 dark:text-teal-200">Get notified when the status changes?</p>
      {state === 'error' && <p className="mt-0.5 text-[11px] text-red-600">{msg}</p>}
      <button
        disabled={state === 'busy'}
        onClick={async () => {
          setState('busy');
          const r = await enablePush(false);
          if (r.ok) setState('on');
          else {
            setMsg(r.reason || 'Could not enable');
            setState('error');
          }
        }}
        className="mt-2 rounded-full bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
      >
        {state === 'busy' ? '…' : '🔔 Turn on notifications'}
      </button>
    </div>
  );
}
