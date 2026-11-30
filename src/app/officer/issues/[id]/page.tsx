import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { OfficerStatusForm } from '@/components/officer/officer-status-form';
import { StatusTimeline } from '@/components/issues/status-timeline';
import { IssueMap } from '@/components/map/issue-map';
import { Badge } from '@/components/ui/badge';
import { parsePostGISPoint } from '@/lib/geo';
import type { IssueRanked, StatusHistoryEntry } from '@/types';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function OfficerIssueDetail({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: issueData, error: issueError } = await supabase
    .from('issues_ranked')
    .select('*')
    .eq('id', id)
    .single();

  if (issueError || !issueData) {
    notFound();
  }

  const issue = issueData as IssueRanked;
  const coords = parsePostGISPoint(issue.location);

  // Fetch status history
  const { data: historyData } = await supabase
    .from('status_history')
    .select('*')
    .eq('issue_id', id)
    .order('created_at', { ascending: false });

  const history = (historyData || []) as StatusHistoryEntry[];

  return (
    <div className="p-4 space-y-6 max-w-4xl mx-auto">
      {/* Header Back Link */}
      <div className="flex items-center justify-between">
        <Link
          href="/officer"
          className="text-xs text-zinc-500 hover:text-cyan-600 transition flex items-center gap-1"
        >
          ← Back to Officer Dashboard
        </Link>
        <span className="text-[11px] font-mono text-zinc-400">
          Ticket #{issue.id.slice(0, 8)}
        </span>
      </div>

      {/* Main Ticket Information */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="info">
              {issue.category?.replace('_', ' ').toUpperCase()}
            </Badge>
            <Badge variant="warning">Severity: {issue.severity}/5</Badge>
            <Badge
              variant={
                issue.status === 'resolved'
                  ? 'success'
                  : issue.status === 'reopened'
                    ? 'danger'
                    : 'neutral'
              }
            >
              Current Status: {issue.status.replace('_', ' ').toUpperCase()}
            </Badge>
          </div>

          {issue.is_overdue && issue.status !== 'resolved' && (
            <span className="text-xs font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/60 px-2.5 py-1 rounded-full animate-pulse">
              ⚠️ SLA BREACH / OVERDUE
            </span>
          )}
        </div>

        {issue.photo_url && (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-black">
            <img
              src={issue.photo_url}
              alt={issue.category || 'Issue'}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Citizen Description
          </h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
            {issue.description}
          </p>
          {issue.address && (
            <p className="text-xs text-zinc-500 pt-1">
              📍 Landmark: {issue.address}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500">
          <div>
            <span className="block text-zinc-400">Reported Date:</span>
            <span>{new Date(issue.created_at).toLocaleString()}</span>
          </div>
          <div>
            <span className="block text-zinc-400">SLA Due Date:</span>
            <span>{issue.due_at ? new Date(issue.due_at).toLocaleString() : 'N/A'}</span>
          </div>
          <div>
            <span className="block text-zinc-400">Priority Score:</span>
            <span className="font-bold text-zinc-800 dark:text-zinc-200">{issue.priority_score}</span>
          </div>
          <div>
            <span className="block text-zinc-400">Reopen Count:</span>
            <span>{issue.reopened_count || 0}</span>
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
    </div>
  );
}
