import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { AdminDashboardView } from '@/components/admin/admin-dashboard-view';
import type { Department, Issue } from '@/types';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const cookieStore = await cookies();
  const hasAdminCookie = cookieStore.get('pradeshta_admin_access')?.value === 'true';

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const admin = createAdminClient();

  let isAdmin = hasAdminCookie;
  if (!isAdmin && user) {
    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role === 'admin') {
      isAdmin = true;
    }
  }

  if (!isAdmin) {
    redirect('/admin/login');
  }

  // Fetch issues
  const { data: issuesData } = await admin
    .from('issues')
    .select('*')
    .order('created_at', { ascending: false });

  // Fetch departments
  const { data: deptsData } = await admin
    .from('departments')
    .select('*')
    .order('name');

  // Fetch citizen profiles metrics
  const { data: citizenProfiles } = await admin
    .from('profiles')
    .select('id, points')
    .eq('role', 'citizen');

  // Fetch officers & pending requests with resilient join fallback
  let officersData: any[] = [];
  try {
    const { data: oData, error: oError } = await admin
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

    if (oData && !oError) {
      officersData = oData;
    } else {
      const { data: fallbackO } = await admin
        .from('profiles')
        .select('id, name, role, department_id, created_at')
        .in('role', ['officer', 'dept_admin'])
        .order('created_at', { ascending: false });
      officersData = fallbackO || [];
    }
  } catch (_) {}

  const issues = (issuesData || []) as Issue[];
  const departments = (deptsData || []) as Department[];
  const officers = officersData;
  const totalCitizens = citizenProfiles?.length || 0;
  const totalPoints = citizenProfiles?.reduce((acc, p) => acc + (p.points || 0), 0) || 0;

  return (
    <AdminDashboardView
      issues={issues}
      departments={departments}
      officers={officers}
      totalCitizens={totalCitizens}
      totalPoints={totalPoints}
    />
  );
}
