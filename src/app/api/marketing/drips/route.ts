import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getDrips, kv_setDrips } from '@/lib/kv';
import { makeId } from '@/types/projects';
import type { DripCampaign } from '@/types/cms';

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const drips = await kv_getDrips();
  return NextResponse.json({ drips }, { status: 200 });
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Campaign name is required' }, { status: 400 });
    }
    const drips = await kv_getDrips();
    const now = new Date().toISOString();
    const steps =
      Array.isArray(body.steps) && body.steps.length > 0
        ? body.steps
        : [
            {
              dayOffset: 1,
              subject: `${name} — Quick Intro`,
              body: 'Hi there! Thanks for connecting with Davis & Garnett. Let us know what neighborhoods or property types you are keeping an eye on.',
            },
            {
              dayOffset: 4,
              subject: 'A quick neighborhood & market note for you',
              body: 'Sharing a few helpful Tampa Bay listings and market numbers this week. Reply anytime if you want a private tour or custom comps.',
            },
          ];

    const item: DripCampaign = {
      id: makeId('drip'),
      name,
      audienceLabel: String(body.audienceLabel || 'All Leads'),
      status: body.status === 'active' ? 'active' : 'paused',
      steps,
      enrolledCount: Number(body.enrolledCount || 0),
      createdAt: now,
      updatedAt: now,
    };

    drips.unshift(item);
    await kv_setDrips(drips);
    return NextResponse.json({ drip: item, drips }, { status: 201 });
  } catch (err) {
    console.error('POST /api/marketing/drips error:', err);
    return NextResponse.json({ error: 'Failed to save drip campaign' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const drips = await kv_getDrips();
    const drip = drips.find((d) => d.id === body.id);
    if (!drip) {
      return NextResponse.json({ error: 'Drip campaign not found' }, { status: 404 });
    }
    if (body.status === 'active' || body.status === 'paused') drip.status = body.status;
    if (body.name !== undefined) drip.name = String(body.name).trim() || drip.name;
    if (body.audienceLabel !== undefined) drip.audienceLabel = String(body.audienceLabel);
    if (Array.isArray(body.steps)) drip.steps = body.steps;
    drip.updatedAt = new Date().toISOString();

    await kv_setDrips(drips);
    return NextResponse.json({ drip, drips }, { status: 200 });
  } catch (err) {
    console.error('PATCH /api/marketing/drips error:', err);
    return NextResponse.json({ error: 'Failed to update drip campaign' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  const drips = await kv_getDrips();
  const next = drips.filter((d) => d.id !== id);
  await kv_setDrips(next);
  return NextResponse.json({ drips: next }, { status: 200 });
}

