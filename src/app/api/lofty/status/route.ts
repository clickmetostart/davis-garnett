import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getAgentSession } from '@/lib/auth';
import { kv_getSettings } from '@/lib/kv';

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let connected = false;
  let tokenSavedAt: number | null = null;
  try {
    const dataPath = path.join(process.cwd(), 'src', 'data', 'loftyToken.json');
    const raw = await fs.readFile(dataPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed?.access_token) {
      connected = true;
      tokenSavedAt = parsed.timestamp || null;
    }
  } catch {
    connected = false;
  }

  const settings = await kv_getSettings().catch(() => ({} as any));
  return NextResponse.json(
    {
      connected,
      tokenSavedAt,
      idxMapUrl: settings?.loftyIdx?.mapUrl || '',
      idxNotes: settings?.loftyIdx?.notes || '',
    },
    { status: 200 }
  );
}

