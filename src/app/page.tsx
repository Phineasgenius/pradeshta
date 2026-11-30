import { HomeView } from '@/components/home/home-view';
import { createClient } from '@/lib/supabase/server';
import { triggerSweep } from '@/lib/lazy/sweep';
import type { IssueRanked } from '@/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();

  // Trigger background sweep (non-blocking)
  triggerSweep().catch(console.error);

  let issues: IssueRanked[] = [];
  let errorMsg: string | null = null;
  try {
    const { data, error } = await supabase
      .from('issues_ranked')
      .select('*')
      .order('priority_score', { ascending: false })
      .limit(50);

    if (error) {
      errorMsg = error.message;
    } else if (data) {
      issues = data as IssueRanked[];
    }
  } catch (err: any) {
    console.warn('Failed to fetch home issues:', err);
    errorMsg = err?.message || 'Failed to fetch issues';
  }

  return <HomeView issues={issues} errorMsg={errorMsg} />;
}
