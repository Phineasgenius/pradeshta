export default function OfficerDashboard() {
  // TODO: Fetch assigned issues for officer's department
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Officer Dashboard</h1>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-cyan-600">0</p>
          <p className="text-xs text-gray-500">Open Issues</p>
        </div>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-orange-500">0</p>
          <p className="text-xs text-gray-500">Overdue</p>
        </div>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-blue-500">0</p>
          <p className="text-xs text-gray-500">In Progress</p>
        </div>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-green-500">0</p>
          <p className="text-xs text-gray-500">Resolved Today</p>
        </div>
      </div>
      {/* TODO: Issue list for officer */}
    </div>
  );
}
