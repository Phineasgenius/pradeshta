import { NextResponse } from 'next/server';
import { getPortalAccess } from '@/lib/auth/portal';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { triggerSweep } from '@/lib/lazy/sweep';
import { verifyResolution } from '@/lib/ai/vlm';
import { notifyIssueEvent, statusTitle } from '@/lib/notifications/hub';
import type { AIVerification, IssueStatus } from '@/types';

export const maxDuration = 45;

const VALID_TRANSITIONS: Record<string, string[]> = {
  reported: ['assigned'],
  assigned: ['in_progress'],
  in_progress: ['pending_verification'],
  pending_verification: ['resolved', 'reopened'],
  resolved: ['reopened'],
  reopened: ['assigned', 'in_progress'],
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { officerId: officerCookieId, isAdmin: hasAdminCookie } = await getPortalAccess();

  const supabase = await createClient();
  const admin = createAdminClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const effectiveUserId = user?.id || officerCookieId || null;

  if (!effectiveUserId && !hasAdminCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!hasAdminCookie && effectiveUserId) {
    const { data: profile } = await admin
      .from('profiles')
      .select('role, department_id, approval_status')
      .eq('id', effectiveUserId)
      .maybeSingle();

    if (
      !profile ||
      !['officer', 'dept_admin', 'admin'].includes(profile.role) ||
      (profile.role === 'officer' && profile.approval_status === 'pending')
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const body = await request.json();
  const {
    status,
    note,
    afterPhotoUrl,
  }: { status: IssueStatus; note?: string; afterPhotoUrl?: string } = body;

  const { data: issue } = await admin
    .from('issues')
    .select('status, department_id, reporter_id, photo_url, category, description')
    .eq('id', id)
    .single();

  if (!issue) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
  }

  const allowed = VALID_TRANSITIONS[issue.status] || [];
  if (!allowed.includes(status)) {
    return NextResponse.json(
      { error: `Cannot transition from ${issue.status} to ${status}` },
      { status: 400 }
    );
  }

  const update: Record<string, unknown> = { status };
  if (status === 'pending_verification') {
    let verifyHours = 72;
    const { data: config } = await admin
      .from('app_config')
      .select('value')
      .eq('key', 'verify_window_hours')
      .single();
    if (config?.value) {
      verifyHours = parseInt(config.value, 10) || 72;
    }

    const deadline = new Date();
    deadline.setHours(deadline.getHours() + verifyHours);
    update.verify_deadline = deadline.toISOString();
  }
  if (status === 'resolved') {
    update.resolved_at = new Date().toISOString();
  }

  const { error: updateError } = await admin
    .from('issues')
    .update(update)
    .eq('id', id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  // AI before/after comparison when the officer submits proof of repair
  let aiVerification: AIVerification | null = null;
  if (
    afterPhotoUrl &&
    issue.photo_url &&
    !afterPhotoUrl.startsWith('data:') &&
    !issue.photo_url.startsWith('data:') &&
    (status === 'pending_verification' || status === 'resolved')
  ) {
    aiVerification = await verifyResolution(issue.photo_url, afterPhotoUrl, issue.category || 'other', issue.description || '');
  }

  const historyRow: Record<string, unknown> = {
    issue_id: id,
    status,
    note: note || null,
    after_photo_url: afterPhotoUrl || null,
    changed_by: effectiveUserId,
    ai_verification: aiVerification,
  };
  const { error: histErr } = await admin.from('status_history').insert(historyRow);
  if (histErr) {
    // e.g. migration 0006 not applied yet: retry without the AI column
    delete historyRow.ai_verification;
    await admin.from('status_history').insert(historyRow);
  }

  // If resolved, award points to the reporter
  if (status === 'resolved' && issue.reporter_id) {
    const { awardPoints } = await import('@/lib/points');
    awardPoints(issue.reporter_id, 'ISSUE_RESOLVED').catch(console.error);
  }

  // Notify reporter + followers (in-app, push, email)
  const verdictLine =
    aiVerification && aiVerification.verdict !== 'unclear'
      ? ` AI photo check: ${aiVerification.verdict.replace('_', ' ')} (${Math.round(aiVerification.confidence * 100)}%).`
      : '';
  await notifyIssueEvent(id, {
    kind: 'status',
    title: statusTitle(status),
    body:
      (note ? `Officer note: ${note}` : status === 'pending_verification' ? 'The department says this is fixed. Is it? Tap to confirm or dispute.' : '') +
      verdictLine,
    excludeUserId: effectiveUserId,
  });

  triggerSweep().catch(console.error);
  return NextResponse.json({ success: true, ai_verification: aiVerification });
}
