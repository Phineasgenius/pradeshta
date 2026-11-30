import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { AdminDashboardView } from '@/components/admin/admin-dashboard-view';
import type { Department, Issue } from '@/types';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const admin = createAdminClient();
  const supabase = await createClient();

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

  // Fetch officers & pending requests
  const { data: officersData } = await admin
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

  const issues = (issuesData || []) as Issue[];
  const departments = (deptsData || []) as Department[];
  const officers = (officersData || []) as any[];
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
