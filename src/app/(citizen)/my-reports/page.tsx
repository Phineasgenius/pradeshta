import { createClient } from '@/lib/supabase/server';
import { MyReportsView } from '@/components/issues/my-reports-view';
import type { Issue } from '@/types';

export default async function MyReportsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let issues: Issue[] = [];
  if (user) {
    const { data: issuesData } = await supabase
      .from('issues')
      .select('*')
      .eq('reporter_id', user.id)
      .order('created_at', { ascending: false });

    issues = (issuesData || []) as Issue[];
  }

  return <MyReportsView user={user} issues={issues} />;
}
