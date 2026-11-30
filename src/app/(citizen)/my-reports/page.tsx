export default function MyReportsPage() {
  // TODO: Fetch current user's issues from Supabase
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">My Reports</h1>
      {/* TODO: IssueCard list filtered by reporter_id */}
      <p className="text-gray-500 dark:text-gray-400 text-sm text-center py-8">
        You haven&apos;t reported any issues yet.
      </p>
    </div>
  );
}
