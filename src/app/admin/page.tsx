import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import type { Department, Issue } from '@/types';

export default async function AdminDashboard() {
  const supabase = await createClient();

  // Fetch counts
  const { data: issuesData } = await supabase.from('issues').select('*');
  const { data: profilesData } = await supabase.from('profiles').select('id, points');
  const { data: deptsData } = await supabase.from('departments').select('*');

  const issues = (issuesData || []) as Issue[];
  const profiles = profilesData || [];
  const departments = (deptsData || []) as Department[];

  const totalIssues = issues.length;
  const openIssues = issues.filter((i) => ['reported', 'assigned'].includes(i.status)).length;
  const inProgressIssues = issues.filter((i) => ['in_progress', 'pending_verification'].includes(i.status)).length;
  const resolvedIssues = issues.filter((i) => i.status === 'resolved');

  // Average resolution time in hours
  let avgResolutionHours = 0;
  if (resolvedIssues.length > 0) {
    const totalMs = resolvedIssues.reduce((acc, curr) => {
      if (curr.resolved_at && curr.created_at) {
        return acc + (new Date(curr.resolved_at).getTime() - new Date(curr.created_at).getTime());
      }
      return acc;
    }, 0);
    avgResolutionHours = Math.round(totalMs / resolvedIssues.length / (1000 * 60 * 60));
  }

  // Department backlog
  const deptBacklog = departments.map((dept) => {
    const deptIssues = issues.filter((i) => i.department_id === dept.id);
    const activeDeptIssues = deptIssues.filter((i) => i.status !== 'resolved');
    const resolvedDeptIssues = deptIssues.filter((i) => i.status === 'resolved');
    return {
      id: dept.id,
      name: dept.name,
      contact_email: dept.contact_email,
      total: deptIssues.length,
      active: activeDeptIssues.length,
      resolved: resolvedDeptIssues.length,
    };
  });

  return (
    <div className="p-4 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Municipal Admin Operations</h1>
          <p className="text-xs text-zinc-500">
            Platform-wide governance, SLA tracking, and department backlogs
          </p>
        </div>
        <Link
          href="/admin/departments"
          className="rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold px-4 py-2 transition shadow-sm"
        >
          Manage Departments & SLAs →
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-cyan-600">{totalIssues}</p>
          <p className="text-xs font-medium text-zinc-500 mt-1">Total Issues</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-amber-500">{openIssues + inProgressIssues}</p>
          <p className="text-xs font-medium text-zinc-500 mt-1">Active Backlog</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-green-600">{resolvedIssues.length}</p>
          <p className="text-xs font-medium text-zinc-500 mt-1">Resolved Issues</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-purple-600">
            {avgResolutionHours > 0 ? `${avgResolutionHours}h` : 'N/A'}
          </p>
          <p className="text-xs font-medium text-zinc-500 mt-1">Avg Resolution Time</p>
        </div>
      </div>

      {/* Department Backlog Breakdown */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Department Backlogs & Performance
        </h2>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="p-3 font-semibold">Department</th>
                  <th className="p-3 font-semibold">Contact Email</th>
                  <th className="p-3 font-semibold text-center">Active Backlog</th>
                  <th className="p-3 font-semibold text-center">Resolved</th>
                  <th className="p-3 font-semibold text-center">Total Assigned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {deptBacklog.map((dept) => (
                  <tr key={dept.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                    <td className="p-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {dept.name}
                    </td>
                    <td className="p-3 text-zinc-500">
                      {dept.contact_email || 'Not configured'}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full font-bold ${
                        dept.active > 0 ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400' : 'text-zinc-400'
                      }`}>
                        {dept.active}
                      </span>
                    </td>
                    <td className="p-3 text-center text-green-600 font-semibold">
                      {dept.resolved}
                    </td>
                    <td className="p-3 text-center text-zinc-600 dark:text-zinc-400">
                      {dept.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Community Engagement Metrics */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Citizen Engagement
        </h3>
        <div className="flex items-center gap-6 text-xs text-zinc-700 dark:text-zinc-300">
          <span>👥 Registered Citizen Profiles: <strong>{profiles.length}</strong></span>
          <span>⭐ Total Points Distributed: <strong>{profiles.reduce((acc, p) => acc + (p.points || 0), 0)}</strong></span>
        </div>
      </div>
    </div>
  );
}
