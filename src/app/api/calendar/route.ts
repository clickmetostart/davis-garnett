import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getCalendarEvents, kv_setCalendarEvents } from '@/lib/kv';
import { makeId } from '@/types/projects';
import type { CalendarEventCategory, CalendarEventItem } from '@/types/cms';

const VALID_CATEGORIES: CalendarEventCategory[] = [
  'Showing',
  'Open House',
  'Inspection',
  'Closing',
  'Meeting',
  'Marketing',
  'Reminder',
];

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const events = await kv_getCalendarEvents();
  return NextResponse.json({ events }, { status: 200 });
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    const date = String(body.date || '').slice(0, 10);
    if (!title || !date) {
      return NextResponse.json({ error: 'Title and date are required' }, { status: 400 });
    }

    const category: CalendarEventCategory = VALID_CATEGORIES.includes(body.category)
      ? body.category
      : 'Meeting';
    const assignee =
      body.assignee === 'mark' || body.assignee === 'rachael' || body.assignee === 'both'
        ? body.assignee
        : 'both';

    const events = await kv_getCalendarEvents();
    const item: CalendarEventItem = {
      id: makeId('cal'),
      title,
      date,
      time: body.time ? String(body.time).trim() : undefined,
      category,
      assignee,
      projectId: body.projectId ? String(body.projectId) : undefined,
      notes: body.notes ? String(body.notes).trim() : undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    events.push(item);
    await kv_setCalendarEvents(events);
    return NextResponse.json({ event: item, events }, { status: 201 });
  } catch (err) {
    console.error('POST /api/calendar error:', err);
    return NextResponse.json({ error: 'Failed to create calendar event' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const events = await kv_getCalendarEvents();
    const ev = events.find((e) => e.id === body.id);
    if (!ev) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }
    if (body.completed !== undefined) ev.completed = Boolean(body.completed);
    if (body.title !== undefined) ev.title = String(body.title).trim() || ev.title;
    if (body.date !== undefined) ev.date = String(body.date).slice(0, 10) || ev.date;
    if (body.time !== undefined) ev.time = body.time ? String(body.time).trim() : undefined;
    if (body.notes !== undefined) ev.notes = body.notes ? String(body.notes).trim() : undefined;
    if (VALID_CATEGORIES.includes(body.category)) ev.category = body.category;

    await kv_setCalendarEvents(events);
    return NextResponse.json({ event: ev, events }, { status: 200 });
  } catch (err) {
    console.error('PATCH /api/calendar error:', err);
    return NextResponse.json({ error: 'Failed to update calendar event' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }
    const events = await kv_getCalendarEvents();
    const next = events.filter((e) => e.id !== id);
    await kv_setCalendarEvents(next);
    return NextResponse.json({ events: next }, { status: 200 });
  } catch (err) {
    console.error('DELETE /api/calendar error:', err);
    return NextResponse.json({ error: 'Failed to delete event' }, { status: 500 });
  }
}

