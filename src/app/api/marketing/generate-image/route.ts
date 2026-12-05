import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { generateGeminiImage, getGeminiStatus } from '@/lib/gemini';
import { kv_saveMedia } from '@/lib/kv';
import { makeId } from '@/types/projects';

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!getGeminiStatus().configured) {
    return NextResponse.json(
      {
        error:
          'Gemini AI is not connected in this environment yet. Add GEMINI_API_KEY in Vercel (or .env.local), or use Upload Image right next to it.',
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const title = String(body?.title || '').trim();
    const topic = String(body?.topic || '').trim();
    const excerpt = String(body?.excerpt || '').trim();
    const contentType = String(body?.contentType || 'article').trim();
    const customPrompt = String(body?.customPrompt || '').trim();

    const subjectParts = [
      customPrompt ? `Requested scene: ${customPrompt}.` : '',
      title ? `Article headline: "${title}".` : '',
      topic ? `Topic focus: "${topic}".` : '',
      excerpt ? `Context: ${excerpt}.` : '',
    ].filter(Boolean);

    const subject =
      subjectParts.length > 0
        ? subjectParts.join(' ')
        : `Editorial Tampa Bay real estate ${contentType.replace(/_/g, ' ')} scene.`;

    const prompt = [
      'Davis & Garnett Real Estate Advisors editorial hero photography in Tampa Bay, Florida (Tampa, St. Petersburg, Hyde Park, Carrollwood, Wesley Chapel, or Gulf Coast).',
      'Warm Florida golden-hour natural sunlight, refined architectural and coastal lifestyle composition, crisp high-end luxury residential or commercial real estate aesthetic.',
      subject,
      'Photorealistic editorial real estate photography, widescreen 16:9 composition. Absolutely NO text, NO typography, NO logos, NO watermarks, NO signage with words, NO borders, NO split-screen collage.',
    ].join(' ');

    const result = await generateGeminiImage({ prompt, aspectRatio: '16:9' });
    if (!result.ok || !result.base64) {
      return NextResponse.json(
        { error: result.error || 'Gemini could not generate an image right now.' },
        { status: 502 }
      );
    }

    const id = makeId('img');
    await kv_saveMedia({
      id,
      mimeType: result.mimeType || 'image/png',
      base64: result.base64,
      filename: `ai-hero-${Date.now()}.png`,
      prompt,
      source: 'ai',
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        ok: true,
        id,
        url: `/api/media/${id}`,
        model: result.model,
        promptUsed: prompt,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('POST /api/marketing/generate-image error:', err);
    return NextResponse.json({ error: 'Failed to generate AI photo' }, { status: 500 });
  }
}

