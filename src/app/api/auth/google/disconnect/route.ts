import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { resolveGmailAdvisorKey } from '@/lib/googleWorkspace';
import { kv_deleteGmailConnection } from '@/lib/kv';

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const advisorKey = resolveGmailAdvisorKey(session, body?.account);
    await kv_deleteGmailConnection(advisorKey);
    return NextResponse.json({ ok: true, advisorKey }, { status: 200 });
  } catch (err) {
    console.error('POST /api/auth/google/disconnect error:', err);
    return NextResponse.json({ error: 'Failed to disconnect Gmail' }, { status: 500 });
  }
}

