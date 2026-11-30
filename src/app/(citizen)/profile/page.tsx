export default function ProfilePage() {
  // TODO: Fetch user profile, badges from Supabase
  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-bold">Profile</h1>

      <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 space-y-2">
        <div className="h-16 w-16 bg-cyan-100 dark:bg-cyan-900 rounded-full flex items-center justify-center text-2xl">
          👤
        </div>
        <p className="font-medium">User Name</p>
        <p className="text-sm text-gray-500">0 points</p>
      </div>

      <div>
        <h2 className="font-semibold mb-2">Badges</h2>
        <p className="text-sm text-gray-500">No badges earned yet.</p>
      </div>

      {/* TODO: Language setting */}
      {/* TODO: Sign out button */}
    </div>
  );
}
