import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const DEFAULT_ADMIN_CODE = process.env.ADMIN_ACCESS_CODE || 'PRADESHTA-ADMIN-2025';

export async function POST(request: Request) {
  const admin = createAdminClient();
  const supabase = await createClient();

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const code = String(body.code || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.name || '').trim() || 'Municipal Administrator';

  if (!code) {
    return NextResponse.json({ error: 'Admin access code is required.' }, { status: 400 });
  }

  // 1. Check code against env var or app_config table
  let isValid = code === DEFAULT_ADMIN_CODE;
  if (!isValid) {
    try {
      const { data: configRow } = await admin
        .from('app_config')
        .select('value')
        .eq('key', 'admin_access_code')
        .maybeSingle();

      if (configRow?.value && configRow.value === code) {
        isValid = true;
      }
    } catch (_) {}
  }

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid administrative security code.' }, { status: 403 });
  }

  // 2. Identify or create user in Supabase auth
  let targetUserId: string | null = null;

  try {
    const { data: authData } = await supabase.auth.getUser();
    if (authData?.user) {
      targetUserId = authData.user.id;
    }
  } catch (_) {}

  if (!targetUserId && email) {
    try {
      const { data: userList } = await admin.auth.admin.listUsers();
      const existing = userList?.users?.find((u) => u.email?.toLowerCase() === email);
      if (existing) {
        targetUserId = existing.id;
      } else {
        const { data: newUser } = await admin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { name, role: 'admin' },
        });
        if (newUser?.user) targetUserId = newUser.user.id;
      }
    } catch (err) {
      console.warn('Admin user resolution error:', err);
    }
  }

  // 3. Update profile to admin role
  if (targetUserId) {
    await admin.from('profiles').upsert(
      {
        id: targetUserId,
        role: 'admin',
        name,
        approval_status: 'approved',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  }

  const response = NextResponse.json({
    success: true,
    message: 'Admin authorization granted.',
  });

  // Set secure admin session cookie for instant portal access
  response.cookies.set('pradeshta_admin_access', 'true', {
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
    httpOnly: true,
    sameSite: 'lax',
  });

  return response;
}
