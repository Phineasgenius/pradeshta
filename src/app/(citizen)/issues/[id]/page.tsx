import { IssueMap } from '@/components/map/issue-map';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function IssueDetailPage({ params }: Props) {
  const { id } = await params;
  // TODO: Fetch issue by id from Supabase
  // TODO: Call refreshIssue(id) via after()
  // TODO: Fetch status_history
  // TODO: Trigger sweep via after()

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Issue Details</h1>
      <p className="text-sm text-gray-500">ID: {id}</p>

      {/* Map */}
      <div className="h-48 rounded-xl overflow-hidden">
        <IssueMap zoom={16} />
      </div>

      {/* TODO: Issue details card */}
      {/* TODO: StatusTimeline */}
      {/* TODO: VoteButtons */}
      {/* TODO: Confirmation UI (if pending_verification) */}
    </div>
  );
}
