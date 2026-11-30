import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { sendEmail } from '@/lib/notifications/email';

export async function GET(request: Request) {
  const admin = createAdminClient();
  const supabase = await createClient();

  // Check admin role
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: adminProfile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', authData.user.id)
    .single();

  if (adminProfile?.role !== 'admin') {
    return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
  }

  // Fetch all officers and pending requests
  const { data: officers } = await admin
    .from('profiles')
    .select(`
      id,
      name,
      role,
      approval_status,
      badge_id,
      designation,
      department_id,
      created_at,
      departments (id, name)
    `)
    .in('role', ['officer', 'dept_admin'])
    .order('created_at', { ascending: false });

  // Fetch department security tokens
  const { data: tokens } = await admin
    .from('department_tokens')
    .select('id, department_id, token_code, is_active, departments(name)');

  return NextResponse.json({
    officers: officers || [],
    tokens: tokens || [],
  });
}

export async function POST(request: Request) {
  const admin = createAdminClient();
  const supabase = await createClient();

  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: adminProfile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', authData.user.id)
    .single();

  if (adminProfile?.role !== 'admin') {
    return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const { action, officerId, departmentId } = body;

  if (action === 'approve') {
    const { data: updated, error } = await admin
      .from('profiles')
      .update({
        approval_status: 'approved',
        department_id: departmentId || undefined,
        updated_at: new Date().toISOString(),
      })
      .eq('id', officerId)
      .select('name, department_id, departments(name)')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Try sending email to pradeshta.demo@gmail.com
    try {
      await sendEmail({
        to: 'pradeshta.demo@gmail.com',
        subject: `[OFFICER APPROVED] Access granted to ${updated?.name || 'Officer'}`,
        html: `
          <h2>Officer Verification Approved</h2>
          <p>Officer <strong>${updated?.name || officerId}</strong> has been approved for department operations.</p>
          <p><a href="${process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000'}/admin">View Admin Operations</a></p>
        `,
      });
    } catch (_) {}

    return NextResponse.json({ success: true, message: 'Officer approved successfully' });
  }

  if (action === 'reject') {
    const { error } = await admin
      .from('profiles')
      .update({
        approval_status: 'rejected',
        role: 'citizen',
        updated_at: new Date().toISOString(),
      })
      .eq('id', officerId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Officer request rejected' });
  }

  if (action === 'revoke') {
    const { error } = await admin
      .from('profiles')
      .update({
        role: 'citizen',
        approval_status: 'rejected',
        department_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', officerId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Officer permissions revoked' });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
