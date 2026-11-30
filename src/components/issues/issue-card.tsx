import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import type { Issue } from '@/types';

interface IssueCardProps {
  issue: Issue;
}

const statusVariant = {
  reported: 'neutral' as const,
  assigned: 'info' as const,
  in_progress: 'warning' as const,
  pending_verification: 'info' as const,
  resolved: 'success' as const,
  reopened: 'danger' as const,
};

export function IssueCard({ issue }: IssueCardProps) {
  const timeAgo = getTimeAgo(issue.created_at);

  return (
    <Link href={`/issues/${issue.id}`}>
      <div className="flex gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 hover:shadow-md transition">
        {issue.photo_url && (
          <img
            src={issue.photo_url}
            alt={issue.category || 'Issue'}
            className="h-20 w-20 rounded-lg object-cover flex-shrink-0"
          />
        )}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={statusVariant[issue.status]}>{issue.status.replace('_', ' ')}</Badge>
            {issue.category && <Badge variant="neutral">{issue.category.replace('_', ' ')}</Badge>}
          </div>
          <p className="text-sm line-clamp-2">{issue.description}</p>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span>👍 {issue.upvotes}</span>
            <span>👎 {issue.downvotes}</span>
            <span>{timeAgo}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
