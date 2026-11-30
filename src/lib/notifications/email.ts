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
    subject: `[OVERDUE] Issue ${issueId.slice(0, 8)} requires attention`,
    html: `
      <h2>SLA Breach Alert</h2>
      <p>The following issue has exceeded its SLA deadline:</p>
      <ul>
        <li><strong>Category:</strong> ${category}</li>
        <li><strong>Description:</strong> ${description}</li>
        <li><strong>Issue ID:</strong> ${issueId}</li>
      </ul>
      <p>Please take immediate action.</p>
      <p><a href="${process.env.NEXT_PUBLIC_API_BASE || ''}/officer/issues/${issueId}">View Issue</a></p>
    `,
  });
}
