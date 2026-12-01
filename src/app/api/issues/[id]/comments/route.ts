import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActor } from '@/lib/auth/officer';
import { followIssue, notifyIssueEvent } from '@/lib/notifications/hub';
import { sendEmail, appUrl, esc } from '@/lib/notifications/email';

/** GET: public discussion thread for an issue (oldest first). */
export async function GET(_r: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('issue_comments')
    .select('id, author_id, author_name, author_role, department_id, is_official, body, created_at, departments(name)')
    .eq('issue_id', id)
    .eq('hidden', false)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) return NextResponse.json({ comments: [], error: error.message });
  return NextResponse.json({ comments: data || [] });
}

/**
 * POST { body }: add a message. Officers/admins post as an "Official response"
 * (notifies reporter + followers). Citizens' messages notify the department by email.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await getActor();
  if (!actor.userId && actor.role === 'citizen') {
    return NextResponse.json({ error: 'Please sign in or submit a report first to join the discussion.' }, { status: 401 });
  }

  const payload = await request.json().catch(() => ({}));
  const text = String(payload.body ?? '').replace(/\s+\n/g, '\n').trim().slice(0, 1000);
  if (text.length < 2) return NextResponse.json({ error: 'Message is empty' }, { status: 400 });

  const admin = createAdminClient();
  const { data: issue } = await admin.from('issues').select('id, department_id, category').eq('id', id).maybeSingle();
  if (!issue) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Light anti-spam: max 5 messages per user per issue per hour
  if (actor.userId) {
    const { count } = await admin
      .from('issue_comments')
      .select('*', { count: 'exact', head: true })
      .eq('issue_id', id)
      .eq('author_id', actor.userId)
      .gte('created_at', new Date(Date.now() - 3600_000).toISOString());
    if ((count ?? 0) >= 5) return NextResponse.json({ error: 'Too many messages. Please wait a while.' }, { status: 429 });
  }

  const isOfficial = actor.role !== 'citizen';
  const displayName = isOfficial
    ? [actor.name, actor.designation].filter(Boolean).join(', ') || 'Municipal Officer'
    : actor.name || 'Citizen';

  const { data: comment, error } = await admin
    .from('issue_comments')
    .insert({
      issue_id: id,
      author_id: actor.userId,
      author_name: displayName.slice(0, 80),
      author_role: actor.role,
      department_id: isOfficial ? actor.departmentId ?? issue.department_id : null,
      is_official: isOfficial,
      body: text,
    })
    .select('id, author_id, author_name, author_role, department_id, is_official, body, created_at')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (isOfficial) {
    await notifyIssueEvent(id, {
      kind: 'official_reply',
      title: 'Official response on your report',
      body: text.slice(0, 200),
      excludeUserId: actor.userId,
    });
  } else {
    if (actor.userId) await followIssue(id, actor.userId);
    await notifyIssueEvent(id, {
      kind: 'comment',
      title: 'New message on an issue you follow',
      body: text.slice(0, 200),
      excludeUserId: actor.userId,
      email: false,
    });
    // Let the responsible department know a citizen is asking something
    if (issue.department_id) {
      const { data: dept } = await admin.from('departments').select('contact_email').eq('id', issue.department_id).maybeSingle();
      if (dept?.contact_email) {
        sendEmail({
          to: dept.contact_email,
          subject: `[CITIZEN MESSAGE] ${String(issue.category).replace(/_/g, ' ')} (${id.slice(0, 8)})`,
          html: `<h2>A citizen posted a message</h2><blockquote>${esc(text)}</blockquote>
            <p><a href="${appUrl()}/officer/issues/${id}">Reply from the officer portal</a></p>`,
        }).catch(() => {});
      }
    }
  }

  return NextResponse.json({ comment });
}
