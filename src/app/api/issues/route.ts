import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { toPostGISPoint } from '@/lib/geo';
import { isCategory } from '@/lib/categories';

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to report an issue.' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  // ---- validate input ----
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'Invalid location' }, { status: 400 });
  }

  const category = isCategory(body.category) ? body.category : 'other';
  const severity = clamp(Math.round(Number(body.severity)) || 3, 1, 5);
  const description = String(body.description ?? '').trim().slice(0, 1000);
  if (!description) {
    return NextResponse.json({ error: 'Please add a description.' }, { status: 400 });
  }

  // Photo must live in this project's bucket, inside the caller's own folder
  const photoUrl = String(body.photo_url ?? '');
  const photoPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/issue-photos/${user.id}/`;
  if (!photoUrl.startsWith(photoPrefix)) {
    return NextResponse.json({ error: 'Invalid photo' }, { status: 400 });
  }

  const force = body.force === true;
  const address = body.address ? String(body.address).slice(0, 200) : null;

  const admin = createAdminClient();
  const point = toPostGISPoint(lat, lng);

  // ---- config (editable in the app_config table) ----
  const { data: cfgRows } = await admin.from('app_config').select('key, value');
  const cfg: Record<string, number> = {};
  for (const row of (cfgRows ?? []) as { key: string; value: string }[]) {
    cfg[row.key] = Number(row.value);
  }
  const num = (key: string, fallback: number) => (Number.isFinite(cfg[key]) ? cfg[key] : fallback);

  // ---- 1. spam limit (server-side, so it can't be bypassed) ----
  const spamMax = num('spam_max', 3);
  const { data: isSpam, error: spamError } = await admin.rpc('check_spam', {
    p_user_id: user.id,
    p_location: point,
    p_radius_m: num('spam_radius_m', 50),
    p_window_hours: num('spam_window_hours', 24),
    p_max: spamMax,
  });
  if (spamError) {
    console.error('check_spam failed:', spamError);
    return NextResponse.json({ error: 'Could not verify your report. Please try again.' }, { status: 500 });
  }
  if (isSpam) {
    return NextResponse.json(
      { error: `You have already sent ${spamMax} reports from this spot recently. Please try again later.` },
      { status: 429 }
    );
  }

  // ---- 2. duplicate: an open issue of the same category is already nearby ----
  if (!force) {
    const { data: duplicateId } = await admin.rpc('find_duplicate', {
      p_category: category,
      p_location: point,
      p_radius_m: num('duplicate_radius_m', 30),
    });
    if (duplicateId) {
      return NextResponse.json({ outcome: 'duplicate', issue_id: duplicateId });
    }
  }

  // ---- 3. a recently resolved issue here: reopen it instead of creating a new one ----
  const { data: reopenId } = await admin.rpc('find_reopenable', {
    p_category: category,
    p_location: point,
    p_radius_m: num('duplicate_radius_m', 30),
    p_reopen_window_days: num('reopen_window_days', 14),
  });
  if (reopenId) {
    const { data: existing } = await admin
      .from('issues')
      .select('reopened_count')
      .eq('id', reopenId)
      .single();
    const { data: sla } = await admin
      .from('category_sla')
      .select('sla_hours')
      .eq('category', category)
      .maybeSingle();
    const hours = Number(sla?.sla_hours) || 72;

    const { error: reopenError } = await admin
      .from('issues')
      .update({
        status: 'reopened',
        reopened_count: (existing?.reopened_count ?? 0) + 1,
        resolved_at: null,
        verify_deadline: null,
        due_at: new Date(Date.now() + hours * 3600 * 1000).toISOString(),
      })
      .eq('id', reopenId);

    if (!reopenError) {
      await admin.from('status_history').insert({
        issue_id: reopenId,
        status: 'reopened',
        note: 'Reopened: a new report was filed at this location',
        changed_by: user.id,
      });
      return NextResponse.json({ outcome: 'reopened', issue_id: reopenId });
    }
    console.error('Reopen failed, creating a new issue instead:', reopenError);
  }

  // ---- 4. create the issue. DB triggers route it to a department and set the SLA ----
  const { data: issue, error: insertError } = await admin
    .from('issues')
    .insert({
      reporter_id: user.id,
      category,
      severity,
      description,
      photo_url: photoUrl,
      location: point,
      address,
    })
    .select('id, status')
    .single();

  if (insertError || !issue) {
    console.error('Insert issue failed:', insertError);
    return NextResponse.json({ error: 'Could not save your report. Please try again.' }, { status: 500 });
  }

  // TODO (sweep step): trigger the lazy sweep here via after()
  return NextResponse.json({ outcome: 'created', issue_id: issue.id, status: issue.status });
}
