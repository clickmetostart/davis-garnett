import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { resolveGmailAdvisorKey, sendViaConnectedGmail } from '@/lib/googleWorkspace';

export async function POST(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { to, cc, bcc, subject, message, threadId, account } = await request.json();
    const advisorKey = resolveGmailAdvisorKey(session, account);

    const res = await sendViaConnectedGmail({
      advisorKey,
      to,
      cc,
      bcc,
      subject,
      html: message,
      threadId,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error || 'No Gmail connected' }, { status: 401 });
    }

    return NextResponse.json({ success: true, messageId: res.messageId });
  } catch (error: any) {
    console.error('Gmail Send API Error:', error);
    return NextResponse.json({ error: error.message || 'Unable to send Gmail' }, { status: 500 });
  }
}
