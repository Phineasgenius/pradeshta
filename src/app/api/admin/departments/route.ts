import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET() {
  const supabase = await createClient();
  const { data: departments } = await supabase.from('departments').select('*').order('name');
  const { data: slas } = await supabase.from('category_sla').select('*').order('category');

  return NextResponse.json({ departments: departments || [], slas: slas || [] });
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const hasAdminCookie = cookieStore.get('pradeshta_admin_access')?.value === 'true';

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!hasAdminCookie) {
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const body = await request.json();
  const admin = createAdminClient();

  if (body.action === 'upsert_department') {
    const { id, name, categories, contact_email, radius_m } = body;
    const payload: any = {
      name,
      categories: Array.isArray(categories) ? categories : [],
      contact_email: contact_email || null,
      radius_m: radius_m || 10000,
    };
    if (id) payload.id = id;

    const { data, error } = await admin
      .from('departments')
      .upsert(payload)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ department: data });
  }

  if (body.action === 'update_sla') {
    const { category, sla_hours } = body;
    const { data, error } = await admin
      .from('category_sla')
      .upsert({ category, sla_hours })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ sla: data });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
