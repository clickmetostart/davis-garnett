import { NextResponse } from 'next/server';
import { kv_getMedia } from '@/lib/kv';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
    return NextResponse.json({ error: 'Invalid media id' }, { status: 400 });
  }

  try {
    const media = await kv_getMedia(id);
    if (!media || !media.base64) {
      return NextResponse.json({ error: 'Media not found' }, { status: 404 });
    }

    const buffer = Buffer.from(media.base64, 'base64');
    const headers: Record<string, string> = {
      'Content-Type': media.mimeType || 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
    };
    if (media.mimeType === 'application/pdf') {
      const safeName = (media.filename || `${id}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
      headers['Content-Disposition'] = `inline; filename="${safeName}"`;
    }
    return new NextResponse(buffer, {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error('GET /api/media/[id] error:', err);
    return NextResponse.json({ error: 'Unable to load media' }, { status: 500 });
  }
}

