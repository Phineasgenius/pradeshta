import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { OfficerStatusForm } from '@/components/officer/officer-status-form';
import { StatusTimeline } from '@/components/issues/status-timeline';
import { IssueMap } from '@/components/map/issue-map';
import { AIInsights } from '@/components/ai/ai-insights';
import { IssueDiscussion } from '@/components/engage/issue-discussion';
import { Badge } from '@/components/ui/badge';
import { parsePostGISPoint } from '@/lib/geo';
import { getSeverityStyle, TIMEFRAME_LABELS } from '@/lib/status';
import type { IssueRanked, StatusHistoryEntry, Department } from '@/types';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function OfficerIssueDetail({ params }: Props) {
  const { id } = await params;
  const admin = createAdminClient();

  let issueData: any = null;
  const { data: rankedItem } = await admin
    .from('issues_ranked')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (rankedItem) {
    issueData = rankedItem;
  } else {
    // Fallback to issues table directly
    const { data: rawItem } = await admin
      .from('issues')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    issueData = rawItem;
  }

  if (!issueData) {
    notFound();
  }

  const issue = issueData as IssueRanked;
  const coords = parsePostGISPoint(issue.location);
  const sev = getSeverityStyle(issue.severity);
  const timeframe = issue.expected_timeframe ? TIMEFRAME_LABELS[issue.expected_timeframe] : null;

  // Fetch departments to resolve names
  const { data: deptsData } = await admin.from('departments').select('id, name');
  const deptMap = new Map((deptsData || []).map((d: any) => [d.id, d.name]));

  const primaryDept = deptMap.get(issue.department_id || '') || 'Unassigned';
  const secondaryDepts = (issue.secondary_department_ids || [])
    .map((id) => deptMap.get(id))
    .filter(Boolean)
    .join(', ');

  // Fetch status history
  const { data: historyData } = await admin
    .from('status_history')
    .select('*')
    .eq('issue_id', id)
    .order('created_at', { ascending: false });

  const history = (historyData || []) as StatusHistoryEntry[];

  return (
    <div className="p-4 space-y-6 max-w-4xl mx-auto w-full">
      {/* Header Back Link */}
      <div className="flex items-center justify-between">
        <Link
          href="/officer"
          className="text-xs text-zinc-500 hover:text-teal-600 transition flex items-center gap-1 font-semibold"
        >
          ← Back to Officer Dashboard
        </Link>
        <span className="text-[11px] font-mono text-zinc-400">
          Ticket #{issue.id.slice(0, 8)}
        </span>
      </div>

      {/* Main Ticket Information */}
      <div className={`rounded-2xl border ${sev.borderColor} bg-white dark:bg-zinc-900/50 p-5 space-y-4 shadow-sm relative overflow-hidden`}>
        <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: sev.color }} />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold capitalize text-zinc-900 dark:text-zinc-50">
              {issue.category?.replace('_', ' ')}
            </span>

            {/* Severity Badge */}
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${sev.bgColor} ${sev.textColor}`}>
              Level {issue.severity}: {sev.label}
            </span>

            <Badge
              variant={
                issue.status === 'resolved'
                  ? 'success'
                  : issue.status === 'reopened'
                    ? 'danger'
                    : 'warning'
              }
            >
              Status: {issue.status.replace('_', ' ').toUpperCase()}
            </Badge>

            {timeframe && (
              <span className="px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-semibold text-xs">
                ⏱️ Citizen Expects: {timeframe.label}
              </span>
            )}
          </div>

          {issue.is_overdue && issue.status !== 'resolved' && (
            <span className="text-xs font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/60 px-2.5 py-1 rounded-full animate-pulse">
              ⚠️ SLA BREACH / OVERDUE
            </span>
          )}
        </div>

        {/* Multi-Department Responsibility Banner */}
        <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3 text-xs flex flex-wrap items-center justify-between gap-2 border border-zinc-200/60 dark:border-zinc-800/60">
          <div className="flex items-center gap-4 flex-wrap">
            <span>
              Primary Department: <strong className="text-teal-700 dark:text-teal-400">{primaryDept}</strong>
            </span>
            {secondaryDepts && (
              <span>
                Co-Responsible Agency: <strong className="text-purple-700 dark:text-purple-400">{secondaryDepts}</strong>
              </span>
            )}
          </div>
          <span className="text-zinc-400 text-[11px]">
            Alert sent to: pradeshta.demo@gmail.com
          </span>
        </div>

        {issue.photo_url && (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-zinc-900">
            <img
              src={issue.photo_url}
              alt={issue.category || 'Issue'}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <h2 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
            Citizen Description
          </h2>
          <p className="text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
            {issue.description}
          </p>
          {issue.address && (
            <p className="text-xs text-zinc-500 pt-1">
              📍 Landmark: {issue.address}
            </p>
          )}
        </div>

        {issue.ai_analysis && <AIInsights analysis={issue.ai_analysis} model={issue.ai_model} />}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500">
          <div>
            <span className="block text-zinc-400">Reported Date:</span>
            <span className="font-medium text-zinc-700 dark:text-zinc-300">{new Date(issue.created_at).toLocaleString()}</span>
          </div>
          <div>
            <span className="block text-zinc-400">SLA Due Date:</span>
            <span className="font-medium text-zinc-700 dark:text-zinc-300">{issue.due_at ? new Date(issue.due_at).toLocaleString() : 'N/A'}</span>
          </div>
          <div>
            <span className="block text-zinc-400">Priority Score:</span>
            <span className="font-bold text-teal-700 dark:text-teal-400">{issue.priority_score}</span>
          </div>
          <div>
            <span className="block text-zinc-400">Reopen Count:</span>
            <span className="font-medium text-zinc-700 dark:text-zinc-300">{issue.reopened_count || 0}</span>
          </div>
        </div>
      </div>

      {/* Status Transition Control */}
      <OfficerStatusForm
        issueId={issue.id}
        currentStatus={issue.status}
      />

      {/* Map */}
      {coords && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Issue GPS Location
          </h3>
          <div className="h-56 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <IssueMap center={coords} zoom={16} issues={[issue]} />
          </div>
        </div>
      )}

      {/* Status History */}
      <div className="space-y-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
          Action History & Evidence
        </h3>
        <StatusTimeline history={history} />
      </div>

      <IssueDiscussion issueId={issue.id} asOfficer />
    </div>
  );
}
