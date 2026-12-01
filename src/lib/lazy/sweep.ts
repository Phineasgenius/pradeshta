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

  // If issues were escalated by sweep, send escalation emails
  if (processedCount > 0) {
    try {
      const { data: escalatedIssues } = await supabase
        .from('issues')
        .select('id, category, description, department_id')
        .not('escalated_at', 'is', null)
        .is('notified_at', null)
        .limit(20);

      if (escalatedIssues && escalatedIssues.length > 0) {
        const { sendEscalationEmail } = await import('@/lib/notifications/email');
        for (const issue of escalatedIssues) {
          if (issue.department_id) {
            const { data: dept } = await supabase
              .from('departments')
              .select('contact_email')
              .eq('id', issue.department_id)
              .single();

            if (dept?.contact_email) {
              await sendEscalationEmail(
                dept.contact_email,
                issue.id,
                issue.category || 'civic_issue',
                issue.description
              );
            }
          }

          const { notifyIssueEvent } = await import('@/lib/notifications/hub');
          await notifyIssueEvent(issue.id, {
            kind: 'escalation',
            title: 'Escalated: past its deadline',
            body: 'This issue missed its resolution deadline and has been escalated to the department head.',
            email: false,
          });

          // Mark notified
          await supabase
            .from('issues')
            .update({ notified_at: new Date().toISOString() })
            .eq('id', issue.id);
        }
      }
    } catch (e) {
      console.warn('Failed to dispatch escalation emails:', e);
    }
  }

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
