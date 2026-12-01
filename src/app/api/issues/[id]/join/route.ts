import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { followIssue, notifyIssueEvent } from '@/lib/notifications/hub';

/**
 * POST /api/issues/[id]/join  ("Me too")
 * A citizen whose new report was detected as a duplicate adds their voice to the
 * existing issue: report_count +1 (raises priority), upvote, and they follow it.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: issue } = await admin.from('issues').select('id, reporter_id, report_count, status').eq('id', id).maybeSingle();
  if (!issue) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const { data: already } = await admin
    .from('issue_followers')
    .select('user_id')
    .eq('issue_id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!already && issue.reporter_id !== user.id) {
    const newCount = (issue.report_count ?? 1) + 1;
    await admin.from('issues').update({ report_count: newCount }).eq('id', id);
    await admin.from('votes').upsert({ issue_id: id, user_id: user.id, value: 1 }, { onConflict: 'issue_id,user_id' });
    await admin.from('status_history').insert({
      issue_id: id,
      status: issue.status,
      note: `Another citizen reported the same problem (now ${newCount} reports)`,
      changed_by: user.id,
    });
    await notifyIssueEvent(id, {
      kind: 'duplicate',
      title: `${newCount} citizens have now reported this`,
      body: 'More people are affected. The issue priority has been raised.',
      excludeUserId: user.id,
      email: false,
    });
  }
  await followIssue(id, user.id);

  const { data: updated } = await admin.from('issues').select('report_count').eq('id', id).single();
  return NextResponse.json({ success: true, report_count: updated?.report_count ?? issue.report_count });
}
