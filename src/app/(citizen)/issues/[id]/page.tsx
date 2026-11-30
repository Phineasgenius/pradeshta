import Link from 'next/link';
import { notFound } from 'next/navigation';
import { IssueMap } from '@/components/map/issue-map';
import { StatusTimeline } from '@/components/issues/status-timeline';
import { VoteButtons } from '@/components/issues/vote-buttons';
import { CitizenVerification } from '@/components/issues/citizen-verification';
import { Badge } from '@/components/ui/badge';
import { parsePostGISPoint } from '@/lib/geo';
import { refreshIssue, triggerSweep } from '@/lib/lazy/sweep';
import { createClient } from '@/lib/supabase/server';
import type { IssueRanked, StatusHistoryEntry } from '@/types';

interface Props {
  params: Promise<{ id: string }>;
}

const statusVariant: Record<string, 'neutral' | 'info' | 'warning' | 'success' | 'danger'> = {
  reported: 'neutral',
  assigned: 'info',
  in_progress: 'warning',
  pending_verification: 'warning',
  resolved: 'success',
  reopened: 'danger',
};

export default async function IssueDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  // Background refresh & sweep
  refreshIssue(id).catch(console.error);
  triggerSweep().catch(console.error);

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

  // Fetch user vote
  let userVote: 1 | -1 | null = null;
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: voteData } = await supabase
      .from('votes')
      .select('value')
      .eq('issue_id', id)
      .eq('user_id', user.id)
      .single();

    if (voteData) {
      userVote = voteData.value as 1 | -1;
    }
  }

  return (
    <div className="p-4 space-y-6 max-w-3xl mx-auto">
      {/* Top Navigation Back */}
      <div className="flex items-center justify-between">
        <Link
          href="/feed"
          className="text-xs text-zinc-500 hover:text-cyan-600 transition flex items-center gap-1"
        >
          ← Back to feed
        </Link>
        <span className="text-[11px] font-mono text-zinc-400">
          ID: {issue.id.slice(0, 8)}
        </span>
      </div>

      {/* Main Issue Card */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 space-y-4 shadow-sm">
        {/* Badges & Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant[issue.status] || 'neutral'}>
              {issue.status.replace('_', ' ').toUpperCase()}
            </Badge>
            {issue.category && (
              <Badge variant="info">
                {issue.category.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
              </Badge>
            )}
            <Badge variant="warning">Severity: {issue.severity}/5</Badge>
          </div>

          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Priority: <strong>{issue.priority_score || 0}</strong></span>
            {issue.is_overdue && (
              <span className="text-red-500 font-bold animate-pulse">⚠️ OVERDUE</span>
            )}
          </div>
        </div>

        {/* Issue Photo */}
        {issue.photo_url && (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-black">
            <img
              src={issue.photo_url}
              alt={issue.category || 'Issue'}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        {/* Description & Address */}
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Description
          </h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
            {issue.description}
          </p>
          {issue.address && (
            <p className="text-xs text-zinc-500 flex items-center gap-1 pt-1">
              📍 <span>{issue.address}</span>
            </p>
          )}
        </div>

        {/* Community Votes */}
        <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <VoteButtons
            issueId={issue.id}
            upvotes={issue.upvotes}
            downvotes={issue.downvotes}
            userVote={userVote}
          />
          <span className="text-xs text-zinc-400">
            Reported {new Date(issue.created_at).toLocaleDateString()}
          </span>
        </div>
      </div>

      {/* Citizen Verification Card (when pending verification) */}
      {issue.status === 'pending_verification' && (
        <CitizenVerification
          issueId={issue.id}
          verifyDeadline={issue.verify_deadline}
        />
      )}

      {/* Location Map */}
      {coords && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Location Map
          </h3>
          <div className="h-56 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <IssueMap center={coords} zoom={16} issues={[issue]} />
          </div>
        </div>
      )}

      {/* Status History Timeline */}
      <div className="space-y-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
          Resolution Timeline
        </h3>
        <StatusTimeline history={history} />
      </div>
    </div>
  );
}
