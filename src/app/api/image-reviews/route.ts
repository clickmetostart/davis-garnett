import { NextResponse } from 'next/server';
import {
  kv_getCmsPosts,
  kv_getImageReviews,
  kv_setCmsPosts,
  kv_setImageReviews,
  type ImageReviewRecord,
} from '@/lib/kv';

async function syncCmsHeroImagesFromReviews(
  reviews: Record<string, ImageReviewRecord>
): Promise<void> {
  const hasCmsReview = Object.keys(reviews).some((k) => k.startsWith('cms:'));
  if (!hasCmsReview) return;

  const cmsPosts = await kv_getCmsPosts();
  if (!cmsPosts.length) return;

  let dirty = false;
  const now = new Date().toISOString();
  for (const post of cmsPosts) {
    const rec = reviews[`cms:${post.id}`];
    if (rec?.status === 'replaced' && rec.replacementUrl && post.heroImage !== rec.replacementUrl) {
      post.heroImage = rec.replacementUrl;
      post.updatedAt = now;
      dirty = true;
    }
  }

  if (dirty) {
    await kv_setCmsPosts(cmsPosts);
  }
}

export async function GET() {
  try {
    const [reviews, cmsPosts] = await Promise.all([
      kv_getImageReviews(),
      kv_getCmsPosts(),
    ]);
    return NextResponse.json({ reviews, cmsPosts });
  } catch (err) {
    console.error('GET /api/image-reviews error:', err);
    return NextResponse.json({ error: 'Unable to load image reviews' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = (await req.json()) as {
      reviews?: Record<string, ImageReviewRecord>;
      id?: string;
      record?: ImageReviewRecord | null;
    };

    if (body.reviews && typeof body.reviews === 'object') {
      await kv_setImageReviews(body.reviews);
      await syncCmsHeroImagesFromReviews(body.reviews);
      return NextResponse.json({ success: true, reviews: body.reviews });
    }

    if (body.id) {
      const current = await kv_getImageReviews();
      if (body.record === null) {
        delete current[body.id];
      } else if (body.record) {
        current[body.id] = {
          ...body.record,
          updatedAt: new Date().toISOString(),
        };
      }
      await kv_setImageReviews(current);
      await syncCmsHeroImagesFromReviews(current);
      return NextResponse.json({ success: true, reviews: current });
    }

    return NextResponse.json({ error: 'Missing reviews map or item id' }, { status: 400 });
  } catch (err) {
    console.error('PUT /api/image-reviews error:', err);
    return NextResponse.json({ error: 'Unable to save image review' }, { status: 500 });
  }
}

