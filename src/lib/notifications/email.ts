import { Resend } from 'resend';

const resendApiKey = process.env.RESEND_API_KEY?.trim();
const resend = resendApiKey && resendApiKey !== 'placeholder' ? new Resend(resendApiKey) : null;

/** Public base URL of the app, for links in emails and push messages. */
export function appUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_API_BASE;
  if (explicit) return explicit.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}

/** Escape user-supplied text before putting it into email HTML. */
export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const DEFAULT_SENDER = process.env.EMAIL_FROM || 'Pradeshta Civic Alert <pradeshta.demo@gmail.com>';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

/**
 * Send an email via Resend or log in development.
 * Uses pradeshta.demo@gmail.com as the official sender.
 */
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  if (!options.to || !options.to.includes('@')) {
    console.warn('Skipping email send: Invalid recipient:', options.to);
    return false;
  }

  // If Resend API key is available, send via Resend
  if (resend) {
    try {
      const { error } = await resend.emails.send({
        from: DEFAULT_SENDER,
        to: options.to,
        subject: options.subject,
        html: options.html,
      });

      if (error) {
        console.warn('Resend email error, falling back to console log:', error.message);
      } else {
        console.log(`[EMAIL SENT] To: ${options.to} | Subject: ${options.subject}`);
        return true;
      }
    } catch (err) {
      console.warn('Resend exception:', err instanceof Error ? err.message : err);
    }
  }

  // Development / Demo fallback log
  console.log(`\n📧 [EMAIL DISPATCH via pradeshta.demo@gmail.com]`);
  console.log(`To: ${options.to}`);
  console.log(`Subject: ${options.subject}`);
  console.log(`Content:\n${options.html.replace(/<[^>]+>/g, ' ').slice(0, 300)}...\n`);
  return true;
}

/** Send SLA escalation email to department admin. */
export async function sendEscalationEmail(
  to: string,
  issueId: string,
  category: string,
  description: string
): Promise<boolean> {
  return sendEmail({
    to,
    subject: `[OVERDUE] Issue ${issueId.slice(0, 8)} requires immediate municipal attention`,
    html: `
      <h2>⚠️ SLA Breach Alert - Pradeshta</h2>
      <p>The following civic issue has exceeded its SLA resolution deadline:</p>
      <ul>
        <li><strong>Category:</strong> ${esc(category)}</li>
        <li><strong>Description:</strong> ${esc(description)}</li>
        <li><strong>Issue ID:</strong> ${esc(issueId)}</li>
      </ul>
      <p>Please take immediate action to resolve or assign field personnel.</p>
      <p><a href="${appUrl()}/officer/issues/${esc(issueId)}">Open Officer Work Ticket</a></p>
    `,
  });
}

/** Send new issue assignment email to department contact. */
export async function sendAssignmentEmail(
  to: string,
  issueId: string,
  category: string,
  description: string,
  deptRole: 'Primary' | 'Co-Responsible' = 'Primary'
): Promise<boolean> {
  return sendEmail({
    to,
    subject: `[${deptRole.toUpperCase()} ASSIGNMENT] ${category.replace('_', ' ')} (${issueId.slice(0, 8)})`,
    html: `
      <h2>New Civic Issue Assigned (${deptRole} Agency)</h2>
      <p>A new citizen report has been routed to your department queue:</p>
      <ul>
        <li><strong>Department Assignment:</strong> ${deptRole}</li>
        <li><strong>Category:</strong> ${esc(category)}</li>
        <li><strong>Description:</strong> ${esc(description)}</li>
        <li><strong>Issue ID:</strong> ${esc(issueId)}</li>
      </ul>
      <p><a href="${appUrl()}/officer/issues/${esc(issueId)}">Open Issue in Officer Portal</a></p>
      <p style="color:#71717a;font-size:12px;margin-top:20px;">Sent by Pradeshta Municipal Platform · pradeshta.demo@gmail.com</p>
    `,
  });
}

/** Send status update email to the citizen reporter. */
export async function sendStatusUpdateEmail(
  to: string,
  issueId: string,
  status: string,
  note?: string
): Promise<boolean> {
  return sendEmail({
    to,
    subject: `[UPDATE] Your reported issue status: ${status.replace('_', ' ').toUpperCase()}`,
    html: `
      <h2>Status Update on Your Civic Report</h2>
      <p>Your issue status has been updated to: <strong>${status.replace('_', ' ')}</strong></p>
      ${note ? `<p><strong>Officer Remarks:</strong> ${esc(note)}</p>` : ''}
      <p><a href="${appUrl()}/issues/${esc(issueId)}">Track Your Issue Live</a></p>
      <p style="color:#71717a;font-size:12px;margin-top:20px;">Sent by Pradeshta Municipal Platform · pradeshta.demo@gmail.com</p>
    `,
  });
}
