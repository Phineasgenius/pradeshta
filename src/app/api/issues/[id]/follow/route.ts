import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { followIssue, unfollowIssue } from '@/lib/notifications/hub';

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** GET: { following, followers } for the current user */
export async function GET(_r: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  const admin = createAdminClient();
  const { count } = await admin.from('issue_followers').select('*', { count: 'exact', head: true }).eq('issue_id', id);
  let following = false;
  if (user) {
    const { data } = await admin.from('issue_followers').select('user_id').eq('issue_id', id).eq('user_id', user.id).maybeSingle();
    following = !!data;
  }
  return NextResponse.json({ following, followers: count ?? 0 });
}

export async function POST(_r: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await followIssue(id, user.id);
  return NextResponse.json({ following: true });
}

export async function DELETE(_r: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await unfollowIssue(id, user.id);
  return NextResponse.json({ following: false });
}
