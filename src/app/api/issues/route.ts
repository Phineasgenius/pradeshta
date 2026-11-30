import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { toPostGISPoint } from '@/lib/geo';
import { isCategory } from '@/lib/categories';
import { triggerSweep } from '@/lib/lazy/sweep';
import { sendAssignmentEmail } from '@/lib/notifications/email';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
  const category = searchParams.get('category');
  const status = searchParams.get('status');
  const offset = (page - 1) * limit;

  const supabase = await createClient();

  let query = supabase.from('issues_ranked').select('*', { count: 'exact' });

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }
  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, count, error } = await query
    .order('priority_score', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Trigger sweep in background
  triggerSweep().catch(console.error);

  return NextResponse.json({
    issues: data || [],
    totalCount: count ?? (data?.length || 0),
    page,
    limit,
    hasMore: count ? offset + (data?.length || 0) < count : false,
  });
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export async function POST(request: Request) {
  const admin = createAdminClient();
  const supabase = await createClient();

  // 1. Identify user or create guest fallback
  let userId: string | null = null;
  try {
    const { data: authData } = await supabase.auth.getUser();
    if (authData?.user) {
      userId = authData.user.id;
    }
  } catch (_) {}

  // If no cookie session, create/find a guest user via admin client
  if (!userId) {
    try {
      const { data: anonData } = await admin.auth.admin.createUser({
        email: `guest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@pradeshta.local`,
        email_confirm: true,
        user_metadata: { is_anonymous: true },
      });
      if (anonData?.user) {
        userId = anonData.user.id;
      }
    } catch (_) {}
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

  // ---- resilient photo handling ----
  let photoUrl = String(body.photo_url || '').trim();

  // If client provided a base64 string, upload via admin client to bypass client RLS issues
  if (!photoUrl && body.photo_base64 && typeof body.photo_base64 === 'string') {
    try {
      const buffer = Buffer.from(body.photo_base64, 'base64');
      const filename = `${userId || 'guest'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error: uploadError } = await admin.storage
        .from('issue-photos')
        .upload(filename, buffer, { contentType: 'image/jpeg', upsert: true });

      if (!uploadError) {
        photoUrl = admin.storage.from('issue-photos').getPublicUrl(filename).data.publicUrl;
      } else {
        console.warn('Admin storage upload failed, using data URL fallback:', uploadError.message);
        photoUrl = `data:image/jpeg;base64,${body.photo_base64.slice(0, 50000)}`; // Safe fallback
      }
    } catch (err) {
      console.warn('Storage handling exception:', err);
    }
  }

  const force = body.force === true;
  const address = body.address ? String(body.address).slice(0, 200) : null;
  const expectedTimeframe = String(body.expected_timeframe || '3d');
  const secondaryDepartmentId = body.secondary_department_id ? String(body.secondary_department_id) : null;

  const point = toPostGISPoint(lat, lng);

  // ---- 1. spam limit (safe check, non-blocking on RPC error) ----
  if (userId) {
    try {
      const { data: isSpam } = await admin.rpc('check_spam', {
        p_user_id: userId,
        p_location: point,
        p_radius_m: 50,
        p_window_hours: 24,
        p_max: 5,
      });
      if (isSpam) {
        return NextResponse.json(
          { error: 'You have sent several reports from this spot recently. Please wait a little while.' },
          { status: 429 }
        );
      }
    } catch (spamErr) {
      console.warn('check_spam RPC skipped:', spamErr);
    }
  }

  // ---- 2. duplicate check (safe) ----
  if (!force) {
    try {
      const { data: duplicateId } = await admin.rpc('find_duplicate', {
        p_category: category,
        p_location: point,
        p_radius_m: 30,
      });
      if (duplicateId) {
        return NextResponse.json({ outcome: 'duplicate', issue_id: duplicateId });
      }
    } catch (_) {}
  }

  // ---- 3. reopen check (safe) ----
  try {
    const { data: reopenId } = await admin.rpc('find_reopenable', {
      p_category: category,
      p_location: point,
      p_radius_m: 30,
      p_reopen_window_days: 14,
    });
    if (reopenId) {
      const { data: existing } = await admin
        .from('issues')
        .select('reopened_count')
        .eq('id', reopenId)
        .single();

      await admin
        .from('issues')
        .update({
          status: 'reopened',
          reopened_count: (existing?.reopened_count ?? 0) + 1,
          resolved_at: null,
          verify_deadline: null,
          due_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        })
        .eq('id', reopenId);

      await admin.from('status_history').insert({
        issue_id: reopenId,
        status: 'reopened',
        note: 'Reopened: a fresh report was filed at this spot',
        changed_by: userId,
      });

      return NextResponse.json({ outcome: 'reopened', issue_id: reopenId });
    }
  } catch (_) {}

  // ---- 4. Auto-route to primary department ----
  let primaryDeptId: string | null = null;
  try {
    const { data: deptId } = await admin.rpc('route_to_department', {
      p_category: category,
      p_location: point,
    });
    if (deptId) primaryDeptId = deptId;
  } catch (_) {
    // Direct SQL fallback if RPC failed
    const { data: matchedDepts } = await admin
      .from('departments')
      .select('id, categories')
      .limit(20);
    const found = matchedDepts?.find((d) => d.categories?.includes(category));
    if (found) primaryDeptId = found.id;
  }

  // ---- 5. Insert the issue ----
  const insertPayload: Record<string, unknown> = {
    reporter_id: userId,
    department_id: primaryDeptId,
    category,
    severity,
    description,
    photo_url: photoUrl || null,
    location: point,
    address,
    expected_timeframe: expectedTimeframe,
  };

  if (secondaryDepartmentId && secondaryDepartmentId !== primaryDeptId) {
    insertPayload.secondary_department_ids = [secondaryDepartmentId];
  }

  const { data: issue, error: insertError } = await admin
    .from('issues')
    .insert(insertPayload)
    .select('id, status, department_id')
    .single();

  if (insertError || !issue) {
    console.error('Insert issue failed:', insertError);
    // If column missing in older DB schema, retry without optional columns
    const { data: fallbackIssue, error: fallbackError } = await admin
      .from('issues')
      .insert({
        reporter_id: userId,
        department_id: primaryDeptId,
        category,
        severity,
        description,
        photo_url: photoUrl || null,
        location: point,
        address,
      })
      .select('id, status, department_id')
      .single();

    if (fallbackError || !fallbackIssue) {
      return NextResponse.json({ error: 'Could not save report. Please try again.' }, { status: 500 });
    }

    return NextResponse.json({ outcome: 'created', issue_id: fallbackIssue.id, status: fallbackIssue.status });
  }

  // ---- 6. Inform Both Departments via Email ----
  // Asynchronously dispatch notification emails so report returns immediately
  (async () => {
    try {
      // 1. Primary department notification
      if (issue.department_id) {
        const { data: pDept } = await admin
          .from('departments')
          .select('name, contact_email')
          .eq('id', issue.department_id)
          .single();

        if (pDept?.contact_email) {
          await sendAssignmentEmail(pDept.contact_email, issue.id, category, description, 'Primary');
        }
      }

      // 2. Secondary department notification (if multiple departments responsible)
      if (secondaryDepartmentId) {
        const { data: sDept } = await admin
          .from('departments')
          .select('name, contact_email')
          .eq('id', secondaryDepartmentId)
          .single();

        if (sDept?.contact_email) {
          await sendAssignmentEmail(sDept.contact_email, issue.id, category, description, 'Co-Responsible');
        }
      }
    } catch (emailErr) {
      console.warn('Department assignment email notification error:', emailErr);
    }
  })();

  // Trigger lazy SLA sweep
  triggerSweep().catch(console.error);

  return NextResponse.json({ outcome: 'created', issue_id: issue.id, status: issue.status });
}
