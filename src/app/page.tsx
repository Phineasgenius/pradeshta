import { HomeView } from '@/components/home/home-view';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { triggerSweep } from '@/lib/lazy/sweep';
import type { IssueRanked } from '@/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();
  const admin = createAdminClient();

  // Trigger background sweep (non-blocking)
  triggerSweep().catch(console.error);

  let issues: IssueRanked[] = [];
  let errorMsg: string | null = null;

  try {
    // 1. Try querying with user anon client
    const { data, error } = await supabase
      .from('issues_ranked')
      .select('*')
      .order('priority_score', { ascending: false })
      .limit(50);

    if (!error && data) {
      issues = data as IssueRanked[];
    } else {
      // 2. Resilient fallback: Try admin client
      const { data: adminData, error: adminError } = await admin
        .from('issues_ranked')
        .select('*')
        .order('priority_score', { ascending: false })
        .limit(50);

      if (!adminError && adminData) {
        issues = adminData as IssueRanked[];
      } else {
        // 3. Fallback to raw issues table if view has permission or schema issues
        const { data: rawIssues, error: rawError } = await admin
          .from('issues')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);

        if (rawIssues && !rawError) {
          issues = rawIssues.map((i) => ({
            ...i,
            priority_score: (i.severity || 3) * 10,
          })) as IssueRanked[];
        } else {
          errorMsg = error?.message || adminError?.message || rawError?.message || 'Failed to fetch issues';
        }
      }
    }
  } catch (err: any) {
    console.warn('Failed to fetch home issues:', err);
    errorMsg = err?.message || 'Failed to fetch issues';
  }

  return <HomeView issues={issues} errorMsg={errorMsg} />;
}
