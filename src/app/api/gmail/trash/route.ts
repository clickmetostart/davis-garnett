import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { getGmailClientForAdvisor, resolveGmailAdvisorKey } from '@/lib/googleWorkspace';

export async function POST(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { threadId, messageId, account } = await request.json();
    const advisorKey = resolveGmailAdvisorKey(session, account);
    const client = await getGmailClientForAdvisor(advisorKey);

    if (!client) {
      return NextResponse.json({ error: 'No Gmail connected', advisorKey }, { status: 401 });
    }

    if (threadId) {
      await client.gmail.users.threads.trash({ userId: 'me', id: threadId });
    } else if (messageId) {
      await client.gmail.users.messages.trash({ userId: 'me', id: messageId });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Gmail API Trash Error:', error);
    return NextResponse.json({ error: error.message || 'Unable to trash thread' }, { status: 500 });
  }
}
