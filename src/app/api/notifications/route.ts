import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** GET: latest 50 notifications + unread count for the signed-in (or guest) user. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ notifications: [], unread: 0 });

  const { data } = await supabase
    .from('notifications')
    .select('id, issue_id, kind, title, body, url, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .is('read_at', null);
  return NextResponse.json({ notifications: data || [], unread: count ?? 0 });
}

/** POST { ids?: string[] } – mark as read (all when ids omitted). */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { ids } = await request.json().catch(() => ({}));
  let q = supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
  if (Array.isArray(ids) && ids.length) q = q.in('id', ids.slice(0, 100));
  await q;
  return NextResponse.json({ success: true });
}
