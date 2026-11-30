import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

/**
 * Send an email via Resend.
 * TODO: Set up verified domain in Resend for production.
 */
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const { error } = await resend.emails.send({
      from: 'Pradeshta <onboarding@resend.dev>',
      to: options.to,
      subject: options.subject,
      html: options.html,
    });

    if (error) {
      console.error('Email send error:', error);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Email error:', error);
    return false;
  }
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
    subject: `[OVERDUE] Issue ${issueId.slice(0, 8)} requires immediate attention`,
    html: `
      <h2>⚠️ SLA Breach Alert</h2>
      <p>The following civic issue has exceeded its SLA resolution deadline:</p>
      <ul>
        <li><strong>Category:</strong> ${category}</li>
        <li><strong>Description:</strong> ${description}</li>
        <li><strong>Issue ID:</strong> ${issueId}</li>
      </ul>
      <p>Please take immediate action to resolve or assign personnel.</p>
      <p><a href="${process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000'}/officer/issues/${issueId}">View Officer Ticket</a></p>
    `,
  });
}

/** Send new issue assignment email to department contact. */
export async function sendAssignmentEmail(
  to: string,
  issueId: string,
  category: string,
  description: string
): Promise<boolean> {
  return sendEmail({
    to,
    subject: `[NEW ISSUE ASSIGNED] ${category.replace('_', ' ')} (${issueId.slice(0, 8)})`,
    html: `
      <h2>New Civic Issue Assigned</h2>
      <p>A new citizen report matching your department has been routed to your queue:</p>
      <ul>
        <li><strong>Category:</strong> ${category}</li>
        <li><strong>Description:</strong> ${description}</li>
        <li><strong>Issue ID:</strong> ${issueId}</li>
      </ul>
      <p><a href="${process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000'}/officer/issues/${issueId}">Open Issue in Officer Portal</a></p>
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
      <h2>Status Update on Your Report</h2>
      <p>Your issue status has been updated to: <strong>${status.replace('_', ' ')}</strong></p>
      ${note ? `<p><strong>Officer Note:</strong> ${note}</p>` : ''}
      <p><a href="${process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000'}/issues/${issueId}">Track Your Issue</a></p>
    `,
  });
}
