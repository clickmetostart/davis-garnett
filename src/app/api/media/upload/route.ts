import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_saveMedia } from '@/lib/kv';
import { makeId } from '@/types/projects';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const MAX_DECODED_BYTES = 6 * 1024 * 1024; // 6 MB

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const contentType = req.headers.get('content-type') || '';
    let base64 = '';
    let mimeType = 'image/jpeg';
    let filename = `upload-${Date.now()}.jpg`;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Missing file in form data' }, { status: 400 });
      }
      mimeType = file.type || 'image/jpeg';
      filename = file.name || filename;
      const buf = Buffer.from(await file.arrayBuffer());
      base64 = buf.toString('base64');
    } else {
      const body = await req.json();
      const rawBase64 = String(body?.base64 || '').trim();
      const dataUrlMatch = rawBase64.match(/^data:([^;]+);base64,(.+)$/);
      if (dataUrlMatch) {
        mimeType = dataUrlMatch[1];
        base64 = dataUrlMatch[2];
      } else {
        mimeType = String(body?.mimeType || 'image/jpeg').trim();
        base64 = rawBase64;
      }
      filename = String(body?.filename || filename).trim() || filename;
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Use JPG, PNG, WebP, GIF, or PDF.' },
        { status: 400 }
      );
    }

    if (!base64) {
      return NextResponse.json({ error: 'Image data is empty' }, { status: 400 });
    }

    const decoded = Buffer.from(base64, 'base64');
    if (decoded.byteLength === 0 || decoded.byteLength > MAX_DECODED_BYTES) {
      return NextResponse.json(
        { error: 'File exceeds 6 MB limit. Please choose a smaller file.' },
        { status: 400 }
      );
    }

    const id = makeId('img');
    await kv_saveMedia({
      id,
      mimeType,
      base64,
      filename,
      source: 'upload',
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json(
      { ok: true, id, url: `/api/media/${id}` },
      { status: 200 }
    );
  } catch (err) {
    console.error('POST /api/media/upload error:', err);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}

