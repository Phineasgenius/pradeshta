export default function AdminDashboard() {
  // TODO: Platform-wide stats
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Admin Dashboard</h1>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold">0</p>
          <p className="text-xs text-gray-500">Total Issues</p>
        </div>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold">0</p>
          <p className="text-xs text-gray-500">Active Users</p>
        </div>
      </div>
      {/* TODO: Department list, SLA config, app_config editor */}
    </div>
  );
}
