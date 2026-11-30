import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { IssueMap } from '@/components/map/issue-map';
import { Badge } from '@/components/ui/badge';
import type { IssueRanked } from '@/types';

export default async function OfficerDashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, department_id, name')
    .eq('id', user?.id || '')
    .single();

  let departmentName = 'All Municipal Departments';
  if (profile?.department_id) {
    const { data: dept } = await supabase
      .from('departments')
      .select('name')
      .eq('id', profile.department_id)
      .single();
    if (dept?.name) departmentName = dept.name;
  }

  // Query issues
  let query = supabase.from('issues_ranked').select('*');
  if (profile?.department_id && profile.role !== 'admin') {
    query = query.eq('department_id', profile.department_id);
  }

  const { data: issuesData } = await query.order('priority_score', { ascending: false });
  const issues = (issuesData || []) as IssueRanked[];

  // Stats
  const openIssues = issues.filter((i) => ['reported', 'assigned'].includes(i.status));
  const overdueIssues = issues.filter((i) => i.is_overdue && i.status !== 'resolved');
  const inProgressIssues = issues.filter((i) => ['in_progress', 'pending_verification'].includes(i.status));

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const resolvedToday = issues.filter(
    (i) => i.status === 'resolved' && i.resolved_at && new Date(i.resolved_at) >= startOfToday
  );

  return (
    <div className="p-4 space-y-6 max-w-5xl mx-auto">
      {/* Officer Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">👮‍♂️</span>
            <h1 className="text-xl font-bold tracking-tight">Officer Dashboard</h1>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Department: <strong className="text-zinc-800 dark:text-zinc-200">{departmentName}</strong>
          </p>
        </div>
        <div className="text-xs text-zinc-400">
          Logged in as <strong>{profile?.name || user?.email || 'Officer'}</strong> ({profile?.role})
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-cyan-600">{openIssues.length}</p>
          <p className="text-xs font-medium text-zinc-500 mt-1">Open Issues</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-red-500">{overdueIssues.length}</p>
          <p className="text-xs font-medium text-zinc-500 mt-1">SLA Overdue</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-amber-500">{inProgressIssues.length}</p>
          <p className="text-xs font-medium text-zinc-500 mt-1">In Progress</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-green-600">{resolvedToday.length}</p>
          <p className="text-xs font-medium text-zinc-500 mt-1">Resolved Today</p>
        </div>
      </div>

      {/* Department Map View */}
      {issues.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold tracking-tight text-zinc-800 dark:text-zinc-200">
            Assigned Issues Map
          </h2>
          <div className="h-64 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
            <IssueMap issues={issues} />
          </div>
        </div>
      )}

      {/* Assigned Issues Queue */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Assigned Work Queue ({issues.length})
          </h2>
        </div>

        {issues.length > 0 ? (
          <div className="space-y-2.5">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3.5 hover:border-cyan-500/50 transition shadow-sm"
              >
                <div className="flex gap-3 min-w-0">
                  {issue.photo_url && (
                    <img
                      src={issue.photo_url}
                      alt={issue.category || 'Issue'}
                      className="h-16 w-16 rounded-lg object-cover flex-shrink-0"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold capitalize">
                        {issue.category?.replace('_', ' ')}
                      </span>
                      <Badge
                        variant={
                          issue.status === 'resolved'
                            ? 'success'
                            : issue.status === 'reopened'
                              ? 'danger'
                              : issue.status === 'in_progress' || issue.status === 'pending_verification'
                                ? 'warning'
                                : 'info'
                        }
                      >
                        {issue.status.replace('_', ' ')}
                      </Badge>
                      {issue.is_overdue && issue.status !== 'resolved' && (
                        <span className="text-[10px] bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400 font-bold px-2 py-0.5 rounded-full">
                          OVERDUE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-1">
                      {issue.description}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                      <span>Priority: <strong>{issue.priority_score}</strong></span>
                      <span>Votes: {issue.upvotes - issue.downvotes}</span>
                      <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2">
                  <Link
                    href={`/officer/issues/${issue.id}`}
                    className="inline-flex items-center justify-center rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3.5 py-1.5 text-xs font-semibold text-white transition shadow-sm"
                  >
                    Manage Ticket →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-12 text-center">
            <p className="text-sm text-zinc-500">No issues currently in queue.</p>
          </div>
        )}
      </div>
    </div>
  );
}
