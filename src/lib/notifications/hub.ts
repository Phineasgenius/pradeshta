/**
 * Notification hub (server-only).
 * One call fans out an issue event to every follower of the issue through:
 *   1. in-app notifications (notifications table, shown in /notifications + bell badge)
 *   2. web push (push_subscriptions, VAPID)
 *   3. email (only for followers with a real email address; guests are skipped)
 */
import * as webpushNs from 'web-push';

// web-push is CommonJS; depending on the bundler interop the API is on .default or the namespace
const webpush: typeof webpushNs =
  (webpushNs as unknown as { default?: typeof webpushNs }).default ?? webpushNs;
import { createAdminClient } from '@/lib/supabase/admin';
import { appUrl, esc, sendEmail } from '@/lib/notifications/email';

export type NotificationKind = 'status' | 'comment' | 'official_reply' | 'duplicate' | 'escalation';

export interface IssueEvent {
  kind: NotificationKind;
  title: string;
  body?: string;
  /** Defaults to the public issue page. */
  url?: string;
  /** Usually the person who caused the event. */
  excludeUserId?: string | null;
  email?: boolean;
}

let vapidReady: boolean | null = null;
function ensureVapid(): boolean {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (vapidReady = false);
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:pradeshta.demo@gmail.com', pub, priv);
    vapidReady = true;
  } catch (err) {
    console.warn('VAPID setup failed:', err instanceof Error ? err.message : err);
    vapidReady = false;
  }
  return vapidReady;
}

export function pushConfigured(): boolean {
  return ensureVapid();
}

export async function followIssue(issueId: string, userId: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from('issue_followers')
    .upsert({ issue_id: issueId, user_id: userId }, { onConflict: 'issue_id,user_id', ignoreDuplicates: true });
  if (error) console.warn('followIssue failed:', error.message);
}

export async function unfollowIssue(issueId: string, userId: string): Promise<void> {
  const admin = createAdminClient();
  await admin.from('issue_followers').delete().eq('issue_id', issueId).eq('user_id', userId);
}

/** Sends a push to all of one user's devices; prunes dead subscriptions. */
export async function pushToUsers(
  userIds: string[],
  payload: { title: string; body?: string; url?: string; tag?: string }
): Promise<number> {
  if (!userIds.length || !ensureVapid()) return 0;
  const admin = createAdminClient();
  const { data: subs } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .in('user_id', userIds);
  if (!subs?.length) return 0;

  const message = JSON.stringify(payload);
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, {
          TTL: 60 * 60 * 24,
        });
        sent++;
        await admin.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).eq('id', s.id);
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);
        else console.warn('Push failed:', code, err instanceof Error ? err.message : err);
      }
    })
  );
  return sent;
}

/** Fan out an event on an issue to all its followers. Never throws. */
export async function notifyIssueEvent(issueId: string, event: IssueEvent): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: followers } = await admin.from('issue_followers').select('user_id').eq('issue_id', issueId);
    const userIds = Array.from(new Set((followers || []).map((f) => f.user_id as string))).filter(
      (u) => u && u !== event.excludeUserId
    );
    if (!userIds.length) return;

    const path = event.url || `/issues/${issueId}`;

    // 1. in-app
    await admin.from('notifications').insert(
      userIds.map((user_id) => ({
        user_id,
        issue_id: issueId,
        kind: event.kind,
        title: event.title.slice(0, 140),
        body: event.body?.slice(0, 500) ?? null,
        url: path,
      }))
    );

    // 2. push
    await pushToUsers(userIds, { title: event.title, body: event.body, url: path, tag: `issue-${issueId}` });

    // 3. email (real addresses only)
    if (event.email !== false) {
      const users = await Promise.all(userIds.slice(0, 50).map((id) => admin.auth.admin.getUserById(id)));
      const link = `${appUrl()}${path}`;
      await Promise.all(
        users
          .map((u) => u.data?.user)
          .filter((u) => u?.email && !u.email.endsWith('@pradeshta.local') && !u.is_anonymous)
          .map((u) =>
            sendEmail({
              to: u!.email!,
              subject: `[Pradeshta] ${event.title}`,
              html: `<h2>${esc(event.title)}</h2>${event.body ? `<p>${esc(event.body)}</p>` : ''}
                <p><a href="${link}">View the issue and its full timeline</a></p>
                <p style="color:#71717a;font-size:12px;margin-top:20px;">You receive this because you reported or follow this issue on Pradeshta.</p>`,
            })
          )
      );
    }
  } catch (err) {
    console.warn('notifyIssueEvent failed:', err instanceof Error ? err.message : err);
  }
}

const STATUS_COPY: Record<string, string> = {
  assigned: 'Assigned to a department',
  in_progress: 'Work has started',
  pending_verification: 'Marked fixed: please confirm',
  resolved: 'Resolved',
  reopened: 'Reopened',
};

export function statusTitle(status: string): string {
  return STATUS_COPY[status] ?? `Status: ${status.replace(/_/g, ' ')}`;
}
