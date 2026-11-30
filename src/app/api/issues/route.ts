import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSpam } from '@/lib/spam/limits';
import { routeToDepartment } from '@/lib/routing/department';
import { triggerSweep } from '@/lib/lazy/sweep';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '20');
  const offset = (page - 1) * limit;

  const supabase = await createClient();

  // TODO: Add filters (category, status, location-based)
  const { data, error } = await supabase
    .from('issues_ranked')
    .select('*')
    .order('priority_score', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Trigger sweep in background
  triggerSweep().catch(console.error);

  return NextResponse.json({ issues: data, page, limit });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { category, severity, description, photoUrl, lat, lng, address } = body;

    // 1. Spam check
    const spamDetected = await isSpam(user.id, lat, lng);
    if (spamDetected) {
      return NextResponse.json(
        { error: 'Too many reports in this area. Please try later.' },
        { status: 429 }
      );
    }

    const admin = createAdminClient();

    // 2. Check for reopenable resolved issue
    const { data: reopenableId } = await admin.rpc('find_reopenable', {
      p_category: category,
      p_location: `SRID=4326;POINT(${lng} ${lat})`,
    });

    if (reopenableId) {
      // TODO: Atomically increment reopened_count
      await admin
        .from('issues')
        .update({
          status: 'reopened',
          photo_url: photoUrl,
        })
        .eq('id', reopenableId);

      await admin.from('status_history').insert({
        issue_id: reopenableId,
        status: 'reopened',
        note: `Reopened with new evidence: ${description}`,
        after_photo_url: photoUrl,
        changed_by: user.id,
      });

      triggerSweep().catch(console.error);
      return NextResponse.json({ issue_id: reopenableId, reopened: true });
    }

    // 3. Check for duplicate open issue
    const { data: duplicateId } = await admin.rpc('find_duplicate', {
      p_category: category,
      p_location: `SRID=4326;POINT(${lng} ${lat})`,
    });

    if (duplicateId) {
      return NextResponse.json({
        duplicate: true,
        existing_issue_id: duplicateId,
        message:
          'A similar issue exists nearby. Would you like to upvote it instead?',
      });
    }

    // 4. Route to department
    const departmentId = await routeToDepartment(category, lat, lng);

    // 5. Calculate due_at from SLA
    let dueAt: string | null = null;
    if (departmentId) {
      const { data: sla } = await admin
        .from('category_sla')
        .select('sla_hours')
        .eq('category', category)
        .single();

      if (sla) {
        const due = new Date();
        due.setHours(due.getHours() + sla.sla_hours);
        dueAt = due.toISOString();
      }
    }

    // 6. Create the issue
    const { data: issue, error: insertError } = await admin
      .from('issues')
      .insert({
        reporter_id: user.id,
        department_id: departmentId,
        category,
        severity,
        description,
        photo_url: photoUrl,
        location: `SRID=4326;POINT(${lng} ${lat})`,
        address,
        status: departmentId ? 'assigned' : 'reported',
        assigned_at: departmentId ? new Date().toISOString() : null,
        due_at: dueAt,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    await admin.from('status_history').insert({
      issue_id: issue.id,
      status: issue.status,
      note: 'Issue created',
      changed_by: user.id,
    });

    // TODO: Award points to reporter

    triggerSweep().catch(console.error);
    return NextResponse.json({ issue }, { status: 201 });
  } catch (error) {
    console.error('Create issue error:', error);
    return NextResponse.json(
      { error: 'Failed to create issue' },
      { status: 500 }
    );
  }
}
