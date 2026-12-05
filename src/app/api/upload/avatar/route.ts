import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_saveMedia } from '@/lib/kv';

export async function POST(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safePrefix = session.agentKey || 'user';
    const mediaId = `avatar_${safePrefix}_${Date.now()}`;

    await kv_saveMedia({
      id: mediaId,
      mimeType: file.type || 'image/png',
      base64: buffer.toString('base64'),
      filename: file.name || 'avatar.png',
      source: 'upload',
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, url: `/api/media/${mediaId}` });
  } catch (error) {
    console.error('Avatar upload error:', error);
    return NextResponse.json({ error: 'Failed to upload avatar' }, { status: 500 });
  }
}
