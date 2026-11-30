import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { sendEmail } from '@/lib/notifications/email';

const MASTER_TOKEN = process.env.MASTER_OFFICER_TOKEN || 'GOVT-OFFICER-2025';

export async function POST(request: Request) {
  const admin = createAdminClient();
  const supabase = await createClient();

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.name || '').trim();
  const departmentId = String(body.department_id || '').trim();
  const type = body.type === 'request' ? 'request' : 'passcode';
  const passcode = String(body.passcode || '').trim();
  const designation = body.designation ? String(body.designation).trim() : null;
  const badgeId = body.badge_id ? String(body.badge_id).trim() : null;

  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'Valid official email address is required.' }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: 'Full name is required.' }, { status: 400 });
  }
  if (!departmentId) {
    return NextResponse.json({ error: 'Department selection is required.' }, { status: 400 });
  }

  // 1. Verify Passcode if instant mode
  if (type === 'passcode') {
    let isValid = passcode === MASTER_TOKEN;

    if (!isValid) {
      // Check department_tokens table
      try {
        const { data: tokenRow } = await admin
          .from('department_tokens')
          .select('token_code, is_active')
          .eq('department_id', departmentId)
          .eq('token_code', passcode)
          .eq('is_active', true)
          .maybeSingle();

        if (tokenRow) isValid = true;
      } catch (_) {}
    }

    if (!isValid) {
      // Check if it matches department pattern fallback
      const { data: dept } = await admin.from('departments').select('name').eq('id', departmentId).single();
      const fallbackCode = dept ? `${dept.name.toUpperCase().replace(/\s+/g, '')}-SECURE` : '';
      if (fallbackCode && passcode.toUpperCase() === fallbackCode) {
        isValid = true;
      }
    }

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid department security passcode. Contact your department admin or use Request Admin Approval.' },
        { status: 403 }
      );
    }
  }

  // 2. Resolve user in auth or create user record
  let targetUserId: string | null = null;

  // Check current session
  try {
    const { data: authData } = await supabase.auth.getUser();
    if (authData?.user && authData.user.email?.toLowerCase() === email) {
      targetUserId = authData.user.id;
    }
  } catch (_) {}

  // If not in session, find user by email in auth
  if (!targetUserId) {
    try {
      const { data: userList } = await admin.auth.admin.listUsers();
      const existing = userList?.users?.find((u) => u.email?.toLowerCase() === email);
      if (existing) {
        targetUserId = existing.id;
      } else {
        // Create user so profile can link to auth.users
        const { data: newUser } = await admin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { name, role: 'officer' },
        });
        if (newUser?.user) targetUserId = newUser.user.id;
      }
    } catch (err) {
      console.warn('Auth user resolution error:', err);
    }
  }

  if (!targetUserId) {
    return NextResponse.json({ error: 'Could not link officer user profile. Please try again.' }, { status: 500 });
  }

  const approvalStatus = type === 'passcode' ? 'approved' : 'pending';

  // 3. Upsert into public.profiles
  const { error: profileError } = await admin.from('profiles').upsert(
    {
      id: targetUserId,
      role: 'officer',
      name,
      department_id: departmentId,
      approval_status: approvalStatus,
      designation,
      badge_id: badgeId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (profileError) {
    console.error('Failed to update officer profile:', profileError);
    // Fallback if designation/badge_id columns not yet migrated
    await admin.from('profiles').upsert(
      {
        id: targetUserId,
        role: 'officer',
        name,
        department_id: departmentId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  }

  // 4. Send email notification to Admin
  (async () => {
    try {
      const { data: dept } = await admin.from('departments').select('name').eq('id', departmentId).single();
      const deptName = dept?.name || 'Municipal Department';

      await sendEmail({
        to: 'pradeshta.demo@gmail.com',
        subject: `[OFFICER ${approvalStatus.toUpperCase()}] ${name} registered for ${deptName}`,
        html: `
          <h2>New Officer Registration Alert</h2>
          <p>An officer has registered on the Pradeshta platform:</p>
          <ul>
            <li><strong>Officer Name:</strong> ${name}</li>
            <li><strong>Official Email:</strong> ${email}</li>
            <li><strong>Department:</strong> ${deptName}</li>
            <li><strong>Verification Mode:</strong> ${type === 'passcode' ? 'Instant Security Passcode' : 'Pending Admin Approval'}</li>
            ${designation ? `<li><strong>Designation:</strong> ${designation}</li>` : ''}
            ${badgeId ? `<li><strong>Badge / Employee ID:</strong> ${badgeId}</li>` : ''}
            <li><strong>Status:</strong> <span style="font-weight:bold;color:${approvalStatus === 'approved' ? '#16a34a' : '#d97706'};">${approvalStatus.toUpperCase()}</span></li>
          </ul>
          <p><a href="${process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000'}/admin">Open Admin Portal to Manage Officers</a></p>
          <p style="color:#71717a;font-size:12px;margin-top:20px;">Pradeshta Civic Alert System · pradeshta.demo@gmail.com</p>
        `,
      });
    } catch (_) {}
  })();

  const response = NextResponse.json({
    status: approvalStatus,
    message:
      approvalStatus === 'approved'
        ? 'Officer access verified successfully.'
        : 'Request submitted for administrator review.',
  });

  if (approvalStatus === 'approved' && targetUserId) {
    response.cookies.set('pradeshta_officer_access', targetUserId, {
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      httpOnly: true,
      sameSite: 'lax',
    });
  }

  return response;
}
