export default function FeedPage() {
  // TODO: Fetch issues from issues_ranked view, paginated
  // TODO: Add filter/sort controls (priority, recent, category)
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Issue Feed</h1>
      {/* TODO: Filter bar */}
      {/* TODO: IssueCard list */}
      <p className="text-gray-500 dark:text-gray-400 text-sm text-center py-8">
        No issues to display yet.
      </p>
    </div>
  );
}
