import { NextResponse } from 'next/server';
import { sendEmail, sendEscalationEmail } from '@/lib/notifications/email';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, to, issueId, category, description, subject, html } = body;

    let success = false;

    if (type === 'escalation') {
      success = await sendEscalationEmail(to, issueId, category, description);
    } else if (type === 'custom') {
      success = await sendEmail({ to, subject, html });
    } else {
      return NextResponse.json(
        { error: 'Invalid notification type' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success });
  } catch (error) {
    console.error('Notify error:', error);
    return NextResponse.json(
      { error: 'Notification failed' },
      { status: 500 }
    );
  }
}
