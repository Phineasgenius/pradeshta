import { createAdminClient } from '@/lib/supabase/admin';
import { StatsDashboard } from '@/components/stats/stats-dashboard';
import type { Department, IssueRanked } from '@/types';

export const dynamic = 'force-dynamic';

export default async function StatsPage() {
  const admin = createAdminClient();

  let issues: IssueRanked[] = [];
  const { data: rankedData, error: rankedError } = await admin
    .from('issues_ranked')
    .select('*')
    .order('created_at', { ascending: false });

  if (rankedData && !rankedError) {
    issues = rankedData as IssueRanked[];
  } else {
    const { data: rawData } = await admin
      .from('issues')
      .select('*')
      .order('created_at', { ascending: false });
    issues = (rawData || []).map((i) => ({
      ...i,
      priority_score: (i.severity || 3) * 10,
      is_overdue: Boolean(i.due_at && new Date(i.due_at).getTime() < Date.now() && i.status !== 'resolved'),
      verification_expired: false,
    })) as IssueRanked[];
  }

  const { data: deptsData } = await admin
    .from('departments')
    .select('*')
    .order('name');

  const departments = (deptsData || []) as Department[];

  return <StatsDashboard issues={issues} departments={departments} />;
}
