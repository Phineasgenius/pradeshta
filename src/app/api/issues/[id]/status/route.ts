import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { triggerSweep } from '@/lib/lazy/sweep';
import type { IssueStatus } from '@/types';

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, department_id')
    .eq('id', user.id)
    .single();

  if (
    !profile ||
    !['officer', 'dept_admin', 'admin'].includes(profile.role)
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const {
    status,
    note,
    afterPhotoUrl,
  }: { status: IssueStatus; note?: string; afterPhotoUrl?: string } = body;

  const admin = createAdminClient();

  const { data: issue } = await admin
    .from('issues')
    .select('status, department_id')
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
    const verifyHours = 72; // TODO: Read from app_config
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

  await admin.from('status_history').insert({
    issue_id: id,
    status,
    note: note || null,
    after_photo_url: afterPhotoUrl || null,
    changed_by: user.id,
  });

  triggerSweep().catch(console.error);
  return NextResponse.json({ success: true });
}
