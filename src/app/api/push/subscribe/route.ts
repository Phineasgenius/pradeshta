import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { pushToUsers } from '@/lib/notifications/hub';

/** POST { subscription: PushSubscriptionJSON, test?: boolean } – save this device for push. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const sub = body.subscription as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | undefined;
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    return NextResponse.json({ error: 'Invalid subscription' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from('push_subscriptions').upsert(
    {
      user_id: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: request.headers.get('user-agent')?.slice(0, 200) ?? null,
    },
    { onConflict: 'endpoint' }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let sent = 0;
  if (body.test) {
    sent = await pushToUsers([user.id], {
      title: 'Notifications are on ✅',
      body: 'You will get updates when your reports change status or an official replies.',
      url: '/my-reports',
    });
  }
  return NextResponse.json({ success: true, test_sent: sent });
}

/** DELETE { endpoint } – stop push on this device. */
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { endpoint } = await request.json().catch(() => ({}));
  if (typeof endpoint === 'string') {
    await createAdminClient().from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', user.id);
  }
  return NextResponse.json({ success: true });
}
