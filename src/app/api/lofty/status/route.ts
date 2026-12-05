import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getLoftyToken, kv_getSettings } from '@/lib/kv';

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const tokenRecord = await kv_getLoftyToken().catch(() => null);
  const settings = await kv_getSettings().catch(() => ({} as any));

  return NextResponse.json(
    {
      connected: Boolean(tokenRecord?.access_token),
      tokenSavedAt: tokenRecord?.timestamp || null,
      idxMapUrl: settings?.loftyIdx?.mapUrl || '',
      idxNotes: settings?.loftyIdx?.notes || '',
    },
    { status: 200 }
  );
}
