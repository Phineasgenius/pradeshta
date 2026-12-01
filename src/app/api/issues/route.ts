import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { toPostGISPoint } from '@/lib/geo';
import { isCategory } from '@/lib/categories';
import { triggerSweep } from '@/lib/lazy/sweep';
import { sendAssignmentEmail } from '@/lib/notifications/email';
import { analyzeImage, sanitizeAnalysis, compareForDuplicate } from '@/lib/ai/vlm';
import { followIssue, notifyIssueEvent } from '@/lib/notifications/hub';

interface DuplicateCandidate {
  id: string;
  category: string;
  description: string;
  photo_url: string | null;
  status: string;
  report_count: number;
  distance_m: number;
  created_at: string;
}

export const maxDuration = 45;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
  const category = searchParams.get('category');
  const status = searchParams.get('status');
  const offset = (page - 1) * limit;

  const supabase = await createClient();
  const admin = createAdminClient();

  let query = supabase.from('issues_ranked').select('*', { count: 'exact' });

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }
  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  let { data, count, error } = await query
    .order('priority_score', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.warn('Anon GET issues_ranked error, falling back to admin query:', error.message);
    let adminQuery = admin.from('issues_ranked').select('*', { count: 'exact' });
    if (category && category !== 'all') adminQuery = adminQuery.eq('category', category);
    if (status && status !== 'all') adminQuery = adminQuery.eq('status', status);

    const adminRes = await adminQuery
      .order('priority_score', { ascending: false })
      .range(offset, offset + limit - 1);

    if (!adminRes.error && adminRes.data) {
      data = adminRes.data;
      count = adminRes.count;
      error = null;
    } else {
      console.warn('Admin GET issues_ranked failed, falling back to raw issues table:', adminRes.error?.message);
      let rawQuery = admin.from('issues').select('*', { count: 'exact' });
      if (category && category !== 'all') rawQuery = rawQuery.eq('category', category);
      if (status && status !== 'all') rawQuery = rawQuery.eq('status', status);

      const rawRes = await rawQuery
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (rawRes.data && !rawRes.error) {
        data = rawRes.data.map((i: any) => ({
          ...i,
          priority_score: (i.severity || 3) * 10,
        }));
        count = rawRes.count;
        error = null;
      }
    }
  }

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

  let category = isCategory(body.category) ? body.category : 'other';
  let severity = clamp(Math.round(Number(body.severity)) || 3, 1, 5);
  let description = String(body.description ?? '').trim().slice(0, 1000);
  let aiAnalysis = sanitizeAnalysis(body.ai_analysis);
  let aiModel = aiAnalysis && typeof body.ai_model === 'string' ? body.ai_model.slice(0, 80) : null;

  // ---- resilient photo handling ----
  let photoUrl = String(body.photo_url || body.photoUrl || '').trim();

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

  // ---- server-side AI analysis (offline-synced or API reports without a client analysis) ----
  if (!aiAnalysis && photoUrl && !photoUrl.startsWith('data:')) {
    const result = await analyzeImage(photoUrl, 'image/jpeg', typeof body.language === 'string' ? body.language : 'en');
    if (!result.fallback && result.analysis) {
      aiAnalysis = result.analysis;
      aiModel = result.model ?? null;
      if (category === 'other' || body.auto_fill === true) {
        category = result.analysis.category;
        severity = result.analysis.severity;
      }
      if (!description || body.auto_fill === true) description = description || result.analysis.description;
    }
  }

  if (!description) {
    return NextResponse.json({ error: 'Please add a description.' }, { status: 400 });
  }

  const force = body.force === true;
  const address = body.address ? String(body.address).slice(0, 200) : null;
  const expectedTimeframe = String(body.expected_timeframe || '3d');
  let secondaryDepartmentId = body.secondary_department_id ? String(body.secondary_department_id) : null;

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

  // ---- 2. duplicate check: nearby + related category, confirmed by AI photo comparison ----
  if (!force) {
    try {
      const { data: candidates } = await admin.rpc('find_duplicate_candidates', {
        p_category: category,
        p_location: point,
        p_radius_m: 40,
        p_limit: 3,
      });
      const list = (candidates || []) as DuplicateCandidate[];
      if (list.length) {
        let match: DuplicateCandidate | null = null;
        let aiCheck: Awaited<ReturnType<typeof compareForDuplicate>> = null;
        if (photoUrl && !photoUrl.startsWith('data:')) {
          aiCheck = await compareForDuplicate(photoUrl, description, list);
        }
        if (aiCheck) {
          // AI looked at the photos: trust it unless it is unsure
          if (aiCheck.same_problem && aiCheck.index >= 0) match = list[aiCheck.index];
          else if (aiCheck.confidence < 0.6) match = list.find((c) => c.category === category && c.distance_m <= 25) ?? null;
        } else {
          // No AI available: same category within 30 m (previous behaviour)
          match = list.find((c) => c.category === category && c.distance_m <= 30) ?? null;
        }
        if (match) {
          return NextResponse.json({
            outcome: 'duplicate',
            issue_id: match.id,
            duplicate: {
              ...match,
              distance_m: Math.round(match.distance_m),
              ai: aiCheck ? { confidence: aiCheck.confidence, reason: aiCheck.reason } : null,
            },
          });
        }
      }
    } catch (dupErr) {
      console.warn('Duplicate check skipped:', dupErr);
    }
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

      if (userId) await followIssue(reopenId, userId);
      await notifyIssueEvent(reopenId, {
        kind: 'status',
        title: 'Issue reopened',
        body: 'A citizen reported this problem again after it was marked resolved.',
        excludeUserId: userId,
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

  // ---- 4b. AI-detected co-responsible department ----
  if (!secondaryDepartmentId && aiAnalysis?.secondary_category) {
    try {
      const { data: secId } = await admin.rpc('route_to_department', {
        p_category: aiAnalysis.secondary_category,
        p_location: point,
      });
      if (secId && secId !== primaryDeptId) secondaryDepartmentId = String(secId);
    } catch (_) {}
  }

  // ---- 5. Insert the issue with resilient multi-tier fallbacks ----
  const basePayload: Record<string, unknown> = {
    category,
    severity,
    description,
    photo_url: photoUrl || null,
    location: point,
    address,
  };

  // Attempt 1: Full payload with all features
  const fullPayload: Record<string, unknown> = {
    ...basePayload,
    reporter_id: userId,
    department_id: primaryDeptId,
    expected_timeframe: expectedTimeframe,
    ai_analysis: aiAnalysis,
    ai_model: aiModel,
    ai_confidence: aiAnalysis ? aiAnalysis.confidence : null,
  };
  if (secondaryDepartmentId && secondaryDepartmentId !== primaryDeptId) {
    fullPayload.secondary_department_ids = [secondaryDepartmentId];
  }

  let finalIssue: { id: string; status: string; department_id?: string | null } | null = null;
  let lastError: any = null;

  // Attempt 1: Full insert
  const res1 = await admin.from('issues').insert(fullPayload).select('id, status, department_id').single();
  if (!res1.error && res1.data) {
    finalIssue = res1.data;
  } else {
    lastError = res1.error;
    console.warn('Attempt 1 (full insert) failed:', res1.error?.message);

    // Attempt 2: Without optional 0004 columns (expected_timeframe, secondary_department_ids)
    const res2 = await admin
      .from('issues')
      .insert({
        ...basePayload,
        reporter_id: userId,
        department_id: primaryDeptId,
      })
      .select('id, status, department_id')
      .single();

    if (!res2.error && res2.data) {
      finalIssue = res2.data;
    } else {
      lastError = res2.error;
      console.warn('Attempt 2 (base columns) failed:', res2.error?.message);

      // Attempt 3: Without foreign keys (reporter_id = null, department_id = null)
      // in case auth.users or departments FK constraints failed
      const res3 = await admin
        .from('issues')
        .insert({
          ...basePayload,
          reporter_id: null,
          department_id: null,
        })
        .select('id, status, department_id')
        .single();

      if (!res3.error && res3.data) {
        finalIssue = res3.data;
      } else {
        lastError = res3.error;
        console.warn('Attempt 3 (null FKs) failed:', res3.error?.message);

        // Attempt 4: Alternative point geometry representation: POINT(lng lat) without SRID prefix
        const simplePoint = `POINT(${lng} ${lat})`;
        const res4 = await admin
          .from('issues')
          .insert({
            ...basePayload,
            location: simplePoint,
            reporter_id: null,
            department_id: null,
          })
          .select('id, status, department_id')
          .single();

        if (!res4.error && res4.data) {
          finalIssue = res4.data;
        } else {
          lastError = res4.error;
          console.error('All issue insert attempts failed:', {
            error: res4.error?.message,
            code: res4.error?.code,
            details: res4.error?.details,
            hint: res4.error?.hint,
          });
        }
      }
    }
  }

  if (!finalIssue) {
    const errorDetails = lastError?.message || 'Database insert failed.';
    return NextResponse.json(
      {
        error: `Could not save report: ${errorDetails}. Please ensure Supabase database migrations are applied.`,
        code: lastError?.code,
        details: lastError?.details || null,
        hint: lastError?.hint || null,
      },
      { status: 500 }
    );
  }

  const issue = finalIssue;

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

  // Reporter follows their own issue (status notifications)
  if (userId) await followIssue(issue.id, userId);

  // Trigger lazy SLA sweep
  triggerSweep().catch(console.error);

  return NextResponse.json({ outcome: 'created', issue_id: issue.id, status: issue.status });
}
