import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { getGmailClientForAdvisor, resolveGmailAdvisorKey } from '@/lib/googleWorkspace';

export async function GET(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const advisorKey = resolveGmailAdvisorKey(session, searchParams.get('account'));
    const client = await getGmailClientForAdvisor(advisorKey);

    if (!client) {
      return NextResponse.json({ error: 'No Gmail connected', advisorKey }, { status: 401 });
    }

    const response = await client.gmail.users.labels.list({ userId: 'me' });
    const labels = response.data.labels || [];

    return NextResponse.json({
      systemLabels: labels.filter((l) => l.type === 'system'),
      customLabels: labels.filter((l) => l.type === 'user'),
    });
  } catch (error: any) {
    console.error('Gmail API Labels Error:', error);
    return NextResponse.json({ error: error.message || 'Unable to load labels' }, { status: 500 });
  }
}
