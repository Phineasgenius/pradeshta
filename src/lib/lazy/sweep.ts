import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Attempt to run the sweep function, throttled to once per 60 seconds.
 * Uses atomic UPDATE ... RETURNING to ensure only one caller runs the sweep.
 *
 * Call via Next.js after() or waitUntil after relevant page loads or user actions.
 */
export async function triggerSweep(): Promise<{ ran: boolean; processed: number }> {
  const supabase = createAdminClient();

  // Atomically try to acquire the sweep lock
  const { data: lockData, error: lockError } = await supabase
    .from('system_state')
    .update({ last_sweep_at: new Date().toISOString() })
    .eq('key', 'sweep')
    .lt('last_sweep_at', new Date(Date.now() - 60_000).toISOString())
    .select();

  if (lockError || !lockData || lockData.length === 0) {
    return { ran: false, processed: 0 };
  }

  const { data, error } = await supabase.rpc('run_sweep', { p_limit: 50 });

  if (error) {
    console.error('Sweep error:', error);
    return { ran: true, processed: 0 };
  }

  const processedCount = (data as number) || 0;

  // Escalation notifications are handled by the database (escalate_overdue() writes in-app
  // notifications + escalation_log, migration 0008) and /api/escalations/dispatch (emails the
  // authority for each level). Sending them here as well would duplicate every email.

  return { ran: true, processed: processedCount };
}

/**
 * Refresh a single issue's derived state.
 * Call when an issue detail page is opened.
 */
export async function refreshIssue(issueId: string): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase.rpc('refresh_issue', {
    p_issue_id: issueId,
  });

  if (error) {
    console.error('Refresh issue error:', error);
  }
}
