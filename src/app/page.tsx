import { IssueMap } from '@/components/map/issue-map';

export default function HomePage() {
  // TODO: Fetch recent/nearby issues from Supabase
  // TODO: Call triggerSweep() via after() or waitUntil

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)]">
      {/* Map Section */}
      <div className="h-1/2 md:h-2/3 relative">
        <IssueMap />
      </div>

      {/* Feed Section */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <h2 className="text-lg font-semibold">Nearby Issues</h2>
        {/* TODO: Render IssueCard list */}
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          No issues found nearby. Be the first to report one!
        </p>
      </div>
    </div>
  );
}
