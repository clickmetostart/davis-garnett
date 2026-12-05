import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getOfficeLocations, kv_setOfficeLocations, type OfficeLocationRecord } from '@/lib/kv';

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locations = await kv_getOfficeLocations();
  return NextResponse.json({ locations }, { status: 200 });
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
      return NextResponse.json({ error: 'Office name is required' }, { status: 400 });
    }
    const locations = await kv_getOfficeLocations();
    const nextItem: OfficeLocationRecord = {
      id: `loc_${Date.now()}`,
      title,
      street: String(body.street || '').trim(),
      city: String(body.city || 'Tampa').trim(),
      state: String(body.state || 'FL').trim(),
      zip: String(body.zip || '').trim(),
      phone: String(body.phone || '').trim(),
      hours: String(body.hours || '').trim(),
      googleMapsUrl: String(body.googleMapsUrl || '').trim(),
      googleReviewUrl: String(body.googleReviewUrl || '').trim(),
      isPrimary: locations.length === 0 ? true : Boolean(body.isPrimary),
    };
    const updated = nextItem.isPrimary
      ? locations.map((l) => ({ ...l, isPrimary: false }))
      : [...locations];
    updated.push(nextItem);
    await kv_setOfficeLocations(updated);
    return NextResponse.json({ location: nextItem, locations: updated }, { status: 201 });
  } catch (err) {
    console.error('POST /api/locations/google error:', err);
    return NextResponse.json({ error: 'Failed to add office location' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const id = String(body.id || '');
    if (!id) {
      return NextResponse.json({ error: 'Location id required' }, { status: 400 });
    }
    const locations = await kv_getOfficeLocations();
    const idx = locations.findIndex((l) => l.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: 'Location not found' }, { status: 404 });
    }
    const makePrimary = Boolean(body.isPrimary);
    const updated = locations.map((l, i) => {
      if (i === idx) {
        return {
          ...l,
          ...body,
          id: l.id,
          isPrimary: makePrimary ? true : body.isPrimary ?? l.isPrimary,
        };
      }
      return makePrimary ? { ...l, isPrimary: false } : l;
    });
    await kv_setOfficeLocations(updated);
    return NextResponse.json({ locations: updated }, { status: 200 });
  } catch (err) {
    console.error('PUT /api/locations/google error:', err);
    return NextResponse.json({ error: 'Failed to update location' }, { status: 500 });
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
  const locations = await kv_getOfficeLocations();
  const filtered = locations.filter((l) => l.id !== id);
  if (filtered.length > 0 && !filtered.some((l) => l.isPrimary)) {
    filtered[0].isPrimary = true;
  }
  await kv_setOfficeLocations(filtered);
  return NextResponse.json({ locations: filtered }, { status: 200 });
}
