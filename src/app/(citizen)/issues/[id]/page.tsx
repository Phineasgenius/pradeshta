import { notFound } from 'next/navigation';
import { IssueDetailView } from '@/components/issues/issue-detail-view';
import { parsePostGISPoint } from '@/lib/geo';
import { refreshIssue, triggerSweep } from '@/lib/lazy/sweep';
import { createClient } from '@/lib/supabase/server';
import type { IssueRanked, StatusHistoryEntry } from '@/types';

interface Props {
  params: Promise<{ id: string }>;
}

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

  return <IssueDetailView issue={issue} history={history} coords={coords} userVote={userVote} />;
}
