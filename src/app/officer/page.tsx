import Link from 'next/link';
import { getPortalAccess } from '@/lib/auth/portal';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { IssueMap } from '@/components/map/issue-map';
import { Badge } from '@/components/ui/badge';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { getSeverityStyle, TIMEFRAME_LABELS } from '@/lib/status';
import type { IssueRanked } from '@/types';

export const dynamic = 'force-dynamic';

export default async function OfficerDashboard() {
  const { officerId: officerCookieId, isAdmin: hasAdminCookie } = await getPortalAccess();

  const supabase = await createClient();
  const admin = createAdminClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const effectiveUserId = user?.id || officerCookieId;

  if (!effectiveUserId && !hasAdminCookie) {
    redirect('/officer/login');
  }

  let profile: any = null;
  if (effectiveUserId) {
    const { data: p } = await admin
      .from('profiles')
      .select('role, department_id, name, designation, badge_id, approval_status')
      .eq('id', effectiveUserId)
      .maybeSingle();
    profile = p;
  }

  if (!hasAdminCookie && (!profile || !['officer', 'dept_admin', 'admin'].includes(profile.role))) {
    redirect('/officer/login');
  }

  // Pending approval screen
  if (profile?.role === 'officer' && profile?.approval_status === 'pending') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-white dark:bg-zinc-900/80 p-8 shadow-sm space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 mx-auto text-2xl">
            ⏳
          </div>
          <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Officer Verification Pending
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Your officer account registration for <strong>{profile.name || user?.email || 'Officer'}</strong> is awaiting administrator approval.
          </p>
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3 text-[11px] text-zinc-500 text-left space-y-1">
            <p>• Account status: <strong className="text-amber-600 dark:text-amber-400">Under Review</strong></p>
            <p>• Notification dispatched to <strong>pradeshta.demo@gmail.com</strong></p>
            <p>• You will have immediate ticket dispatch access once approved</p>
          </div>
          <a
            href="/"
            className="inline-block w-full rounded-full border border-zinc-200 dark:border-zinc-700 py-2.5 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
          >
            ← Return to Citizen Map
          </a>
        </div>
      </div>
    );
  }

  let departmentName = 'All Municipal Departments';
  if (profile?.department_id) {
    const { data: dept } = await admin
      .from('departments')
      .select('name')
      .eq('id', profile.department_id)
      .maybeSingle();
    if (dept?.name) departmentName = dept.name;
  }

  // Query issues (include both primary and secondary assignments with fallback)
  let allIssues: IssueRanked[] = [];
  const { data: issuesData, error: issuesError } = await admin
    .from('issues_ranked')
    .select('*')
    .order('priority_score', { ascending: false });

  if (issuesData && !issuesError) {
    allIssues = issuesData as IssueRanked[];
  } else {
    // Fallback to issues table directly if view is temporarily unmigrated
    const { data: rawData } = await admin
      .from('issues')
      .select('*')
      .order('created_at', { ascending: false });
    allIssues = (rawData || []).map((i) => ({
      ...i,
      priority_score: (i.severity || 3) * 10,
    })) as IssueRanked[];
  }

  // Filter for this officer's department unless admin
  let issues = allIssues;
  if (profile?.department_id && profile.role !== 'admin' && !hasAdminCookie) {
    issues = allIssues.filter(
      (i) =>
        i.department_id === profile.department_id ||
        (i.secondary_department_ids && i.secondary_department_ids.includes(profile.department_id))
    );
  }

  // Unresolved first, then by priority score (P1 at the top)
  issues = [...issues].sort(
    (a, b) => Number(a.status === 'resolved') - Number(b.status === 'resolved') || (b.priority_score ?? 0) - (a.priority_score ?? 0)
  );
  const bandCounts = { P1: 0, P2: 0, P3: 0, P4: 0 } as Record<string, number>;
  for (const i of issues) if (i.status !== 'resolved' && i.priority_band) bandCounts[i.priority_band]++;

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
    <div className="p-4 space-y-6 max-w-5xl mx-auto w-full">
      {/* Officer Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">👮‍♂️</span>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Officer Dashboard
            </h1>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Department: <strong className="text-zinc-800 dark:text-zinc-200">{departmentName}</strong>
          </p>
        </div>
        <div className="text-xs text-zinc-500 flex flex-wrap items-center gap-2.5">
          <span>
            Officer: <strong>{profile?.name || user?.email || 'Officer'}</strong>
            {profile?.designation ? ` (${profile.designation})` : ''}
          </span>
          <Link
            href="/stats"
            className="rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-teal-500 transition"
          >
            🏆 Dept Leaderboard
          </Link>
          <Link
            href="/reports"
            className="rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-teal-500 transition"
          >
            📊 Report
          </Link>
          {profile?.role === 'admin' && (
            <Link
              href="/admin"
              className="rounded-full bg-teal-600 text-white px-3 py-1 text-xs font-semibold hover:bg-teal-700 shadow-sm"
            >
              Admin Operations →
            </Link>
          )}
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-teal-600 dark:text-teal-400">{openIssues.length}</p>
          <p className="text-xs font-semibold text-zinc-500 mt-1">Open Queue</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-red-500">{overdueIssues.length}</p>
          <p className="text-xs font-semibold text-zinc-500 mt-1">SLA Overdue</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-amber-500">{inProgressIssues.length}</p>
          <p className="text-xs font-semibold text-zinc-500 mt-1">In Progress</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
          <p className="text-3xl font-extrabold text-emerald-600">{resolvedToday.length}</p>
          <p className="text-xs font-semibold text-zinc-500 mt-1">Resolved Today</p>
        </div>
      </div>

      {/* Priority breakdown of the open queue */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3 text-xs">
        <span className="font-semibold text-zinc-600 dark:text-zinc-300">Open by priority:</span>
        {(['P1', 'P2', 'P3', 'P4'] as const).map((b) => (
          <span key={b} className="flex items-center gap-1">
            <PriorityBadge band={b} /> <strong>{bandCounts[b]}</strong>
          </span>
        ))}
        <span className="ml-auto text-[11px] text-zinc-400">Score = severity + votes + repeat reports + reopenings + overdue + age</span>
      </div>

      {/* Department Map View */}
      {issues.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-bold tracking-tight text-zinc-800 dark:text-zinc-200">
            Assigned Geographic Work Area
          </h2>
          <div className="h-64 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
            <IssueMap issues={issues} />
          </div>
        </div>
      )}

      {/* Assigned Issues Queue */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Work Tickets ({issues.length})
          </h2>
        </div>

        {issues.length > 0 ? (
          <div className="space-y-2.5">
            {issues.map((issue) => {
              const sev = getSeverityStyle(issue.severity);
              const timeframe = issue.expected_timeframe ? TIMEFRAME_LABELS[issue.expected_timeframe] : null;
              const isSecondary =
                profile?.department_id &&
                issue.department_id !== profile.department_id &&
                issue.secondary_department_ids?.includes(profile.department_id);

              return (
                <div
                  key={issue.id}
                  className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 rounded-2xl border ${sev.borderColor} bg-white dark:bg-zinc-900/60 p-3.5 transition-all duration-150 hover:shadow-md relative overflow-hidden`}
                >
                  {/* Left severity accent */}
                  <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: sev.color }} />

                  <div className="flex gap-3 min-w-0 pl-1.5">
                    {issue.photo_url ? (
                      <img
                        src={issue.photo_url}
                        alt={issue.category || 'Issue'}
                        className="h-16 w-16 rounded-xl object-cover flex-shrink-0 bg-zinc-100 dark:bg-zinc-800"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-[10px] text-zinc-400">
                        No photo
                      </div>
                    )}

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold capitalize text-zinc-900 dark:text-zinc-100">
                          {issue.category?.replace('_', ' ')}
                        </span>

                        {issue.status !== 'resolved' && <PriorityBadge band={issue.priority_band} score={issue.priority_score} />}
                        {(issue.report_count ?? 1) > 1 && (
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
                            👥 {issue.report_count} reports
                          </span>
                        )}

                        {/* Severity Badge */}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sev.bgColor} ${sev.textColor}`}>
                          Sev {issue.severity}: {sev.label}
                        </span>

                        {/* Status Badge */}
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

                        {/* Co-Responsible Agency Flag */}
                        {isSecondary && (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                            🤝 Co-Responsible Agency
                          </span>
                        )}

                        {issue.is_overdue && issue.status !== 'resolved' && (
                          <span className="text-[10px] bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400 font-bold px-2 py-0.5 rounded-full">
                            OVERDUE
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-1">
                        {issue.description}
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-zinc-400 flex-wrap">
                        <span>Priority: <strong>{issue.priority_score}</strong></span>
                        <span>Votes: {issue.upvotes - issue.downvotes}</span>
                        {timeframe && (
                          <span className="text-teal-700 dark:text-teal-400 font-semibold">
                            Citizen Expects: {timeframe.badge}
                          </span>
                        )}
                        <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 flex-shrink-0">
                    <Link
                      href={`/officer/issues/${issue.id}`}
                      className="inline-flex items-center justify-center rounded-full bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-sm transition"
                    >
                      Manage Ticket →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-12 text-center">
            <p className="text-xs text-zinc-500">No issues currently in your department work queue.</p>
          </div>
        )}
      </div>
    </div>
  );
}
