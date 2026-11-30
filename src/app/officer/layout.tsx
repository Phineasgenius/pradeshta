import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function OfficerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/officer/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, approval_status, name')
    .eq('id', user.id)
    .single();

  if (!profile || !['officer', 'dept_admin', 'admin'].includes(profile.role)) {
    redirect('/officer/login');
  }

  // If officer registration is pending administrator approval
  if (profile.role === 'officer' && profile.approval_status === 'pending') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-white dark:bg-zinc-900/80 p-8 shadow-sm space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 mx-auto text-2xl">
            ⏳
          </div>
          <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Officer Verification Pending
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Your officer account registration for <strong>{profile.name || user.email}</strong> is awaiting approval by the Municipal Administrator.
          </p>
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3 text-[11px] text-zinc-500 text-left space-y-1">
            <p>• Account status: <strong className="text-amber-600 dark:text-amber-400">Under Review</strong></p>
            <p>• Department notification has been dispatched to <strong>pradeshta.demo@gmail.com</strong></p>
            <p>• You will have immediate ticket dispatch access once approved</p>
          </div>
          <a
            href="/"
            className="inline-block w-full rounded-full border border-zinc-200 dark:border-zinc-700 py-2.5 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
          >
            ← Return to Citizen Map
          </a>
        </div>
      </div>
    );
  }

  return <div>{children}</div>;
}
