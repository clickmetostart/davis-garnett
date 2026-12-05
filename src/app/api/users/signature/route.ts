import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getEmailSignature, kv_setEmailSignature } from '@/lib/kv';

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const record = await kv_getEmailSignature(session.agentKey);
    return NextResponse.json({
      signature: record.signature || '',
      signatureData: record.signatureData || null,
    });
  } catch (error: any) {
    console.error('Failed to get signature:', error);
    return NextResponse.json({ error: error.message || 'Failed' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const { signature, signatureData } = await request.json();
    await kv_setEmailSignature(session.agentKey, {
      signature: String(signature || ''),
      signatureData: signatureData || null,
    });
    return NextResponse.json({ success: true, signature: String(signature || '') });
  } catch (error: any) {
    console.error('Failed to save signature:', error);
    return NextResponse.json({ error: error.message || 'Failed' }, { status: 500 });
  }
}
