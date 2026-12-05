import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  kv_getCalendarEvents,
  kv_getCmsPosts,
  kv_getImageReviews,
  kv_getListings,
  kv_setCalendarEvents,
  kv_setCmsPosts,
  kv_setImageReviews,
  kv_setListings,
} from '@/lib/kv';
import { makeId } from '@/types/projects';
import type { CmsContentType, CmsPost, CmsStatus } from '@/types/cms';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 70);
}

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const posts = await kv_getCmsPosts();
  return NextResponse.json({ posts }, { status: 200 });
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const posts = await kv_getCmsPosts();
    const now = new Date().toISOString();
    const existingIdx = body.id ? posts.findIndex((p) => p.id === body.id) : -1;
    const previousHeroImage = existingIdx >= 0 ? posts[existingIdx].heroImage : undefined;

    const status: CmsStatus =
      body.status === 'published' || body.status === 'scheduled' || body.status === 'draft'
        ? body.status
        : 'draft';

    const contentType: CmsContentType = body.contentType || 'article';
    const rawSlug = slugify(body.slug || title) || `post-${Date.now()}`;

    // Ensure unique slug across other posts
    let uniqueSlug = rawSlug;
    let counter = 2;
    while (posts.some((p, i) => i !== existingIdx && p.slug === uniqueSlug)) {
      uniqueSlug = `${rawSlug}-${counter++}`;
    }

    const saved: CmsPost = {
      id: existingIdx >= 0 ? posts[existingIdx].id : makeId('cms'),
      title,
      slug: uniqueSlug,
      contentType,
      status,
      scheduledFor: body.scheduledFor ? String(body.scheduledFor).slice(0, 10) : undefined,
      publishedAt:
        status === 'published'
          ? (existingIdx >= 0 && posts[existingIdx].publishedAt) || now
          : existingIdx >= 0
          ? posts[existingIdx].publishedAt
          : undefined,
      authorName: String(body.authorName || session.displayName),
      excerpt: String(body.excerpt || '').trim(),
      bodyMarkdown: String(body.bodyMarkdown || '').trim(),
      heroImage: body.heroImage ? String(body.heroImage).trim() : undefined,
      seoTitle: body.seoTitle ? String(body.seoTitle).trim() : undefined,
      seoDescription: body.seoDescription ? String(body.seoDescription).trim() : undefined,
      linkedListingId: body.linkedListingId ? String(body.linkedListingId) : undefined,
      emailSubject: body.emailSubject ? String(body.emailSubject).trim() : undefined,
      emailBody: body.emailBody ? String(body.emailBody).trim() : undefined,
      social: body.social && typeof body.social === 'object' ? body.social : {},
      createdAt: existingIdx >= 0 ? posts[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      posts[existingIdx] = saved;
    } else {
      posts.unshift(saved);
    }
    await kv_setCmsPosts(posts);

    // Register / sync post photo in Site Photo Review (dg:image_reviews) tied to /insights/[slug]
    const reviewKey = `cms:${saved.id}`;
    const reviews = await kv_getImageReviews();
    const existingReview = reviews[reviewKey];
    if (!existingReview) {
      reviews[reviewKey] = {
        status: 'unreviewed',
        note: '',
        updatedAt: now,
      };
      await kv_setImageReviews(reviews);
    } else if (previousHeroImage !== saved.heroImage) {
      reviews[reviewKey] = {
        ...existingReview,
        status: 'unreviewed',
        replacementUrl: undefined,
        usePlaceholder: false,
        updatedAt: now,
      };
      await kv_setImageReviews(reviews);
    }

    // Optional: Sync scheduled publish date to Master Calendar
    if (status === 'scheduled' && saved.scheduledFor) {
      const events = await kv_getCalendarEvents();
      const calId = `cal_cms_${saved.id}`;
      const filtered = events.filter((e) => e.id !== calId);
      filtered.push({
        id: calId,
        title: `Publish: ${saved.title}`,
        date: saved.scheduledFor,
        category: 'Marketing',
        assignee: 'both',
        notes: `Scheduled ${saved.contentType} post`,
        completed: false,
        createdAt: now,
      });
      await kv_setCalendarEvents(filtered);
    }

    // Optional: Feature linked listing when requested
    if (status === 'published' && body.alsoFeatureListing && saved.linkedListingId) {
      const listings = await kv_getListings();
      const target = listings.find((l: any) => String(l.id) === String(saved.linkedListingId));
      if (target) {
        target.featured = true;
        target.updatedAt = now;
        await kv_setListings(listings);
      }
    }

    return NextResponse.json({ post: saved, posts }, { status: 200 });
  } catch (err) {
    console.error('POST /api/marketing/content error:', err);
    return NextResponse.json({ error: 'Failed to save content' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  const posts = await kv_getCmsPosts();
  const next = posts.filter((p) => p.id !== id);
  await kv_setCmsPosts(next);

  const reviews = await kv_getImageReviews();
  const reviewKey = `cms:${id}`;
  if (reviews[reviewKey]) {
    delete reviews[reviewKey];
    await kv_setImageReviews(reviews);
  }

  return NextResponse.json({ posts: next }, { status: 200 });
}

