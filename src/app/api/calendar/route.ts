import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  CALENDAR_CATEGORY_META,
  getCalendarClientForAdvisor,
  getPartnerAdvisor,
  resolveGmailAdvisorKey,
} from '@/lib/googleWorkspace';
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

function parseTimeTo24h(timeStr?: string): { hours: number; minutes: number } | null {
  if (!timeStr) return null;
  const clean = timeStr.trim().toUpperCase();
  const m12 = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (m12) {
    let hours = parseInt(m12[1], 10);
    const minutes = parseInt(m12[2] || '0', 10);
    if (m12[3] === 'PM' && hours < 12) hours += 12;
    if (m12[3] === 'AM' && hours === 12) hours = 0;
    return { hours, minutes };
  }
  const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return { hours: parseInt(m24[1], 10), minutes: parseInt(m24[2], 10) };
  }
  return null;
}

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
    const location = body.location ? String(body.location).trim() : undefined;
    const notes = body.notes ? String(body.notes).trim() : undefined;
    const time = body.time ? String(body.time).trim() : undefined;

    const creatorKey = resolveGmailAdvisorKey(session, body.account);
    const partner = getPartnerAdvisor(creatorKey);

    const attendeeSet = new Set<string>();
    if (body.inviteCoAdvisor || assignee === 'both') {
      attendeeSet.add(partner.email.toLowerCase());
    }
    const rawGuests = Array.isArray(body.guestEmails)
      ? body.guestEmails
      : String(body.guestEmails || '').split(/[\s,;]+/);
    for (const g of rawGuests) {
      const email = String(g || '').trim().toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        attendeeSet.add(email);
      }
    }
    const attendeesList = Array.from(attendeeSet);

    let googleEventId: string | undefined;
    let googleCalendarAccount: 'mark' | 'rachael' | undefined;
    let googleHtmlLink: string | undefined;
    let meetLink: string | undefined;
    let googleSyncStatus: 'synced' | 'not_connected' | 'skipped' | 'error' =
      body.syncToGoogle === false ? 'skipped' : 'not_connected';

    if (body.syncToGoogle !== false) {
      const calClient = await getCalendarClientForAdvisor(creatorKey);
      if (calClient && calClient.capabilities.calendar) {
        try {
          const parsedTime = parseTimeTo24h(time);
          let start: { date?: string; dateTime?: string; timeZone?: string };
          let end: { date?: string; dateTime?: string; timeZone?: string };

          if (parsedTime) {
            const hh = String(parsedTime.hours).padStart(2, '0');
            const mm = String(parsedTime.minutes).padStart(2, '0');
            const endHours = (parsedTime.hours + 1) % 24;
            const endHh = String(endHours).padStart(2, '0');
            let endDateStr = date;
            if (parsedTime.hours === 23) {
              const dObj = new Date(`${date}T12:00:00Z`);
              dObj.setUTCDate(dObj.getUTCDate() + 1);
              endDateStr = dObj.toISOString().slice(0, 10);
            }
            start = { dateTime: `${date}T${hh}:${mm}:00`, timeZone: 'America/New_York' };
            end = { dateTime: `${endDateStr}T${endHh}:${mm}:00`, timeZone: 'America/New_York' };
          } else {
            const dObj = new Date(`${date}T12:00:00Z`);
            dObj.setUTCDate(dObj.getUTCDate() + 1);
            start = { date };
            end = { date: dObj.toISOString().slice(0, 10) };
          }

          const includeMeet = Boolean(body.includeMeetLink);
          const insertRes = await calClient.calendar.events.insert({
            calendarId: 'primary',
            sendUpdates: attendeesList.length > 0 ? 'all' : 'none',
            conferenceDataVersion: includeMeet ? 1 : 0,
            requestBody: {
              summary: title,
              location,
              description: notes,
              colorId: CALENDAR_CATEGORY_META[category]?.colorId || '3',
              start,
              end,
              ...(attendeesList.length > 0
                ? { attendees: attendeesList.map((email) => ({ email })) }
                : {}),
              ...(includeMeet
                ? {
                    conferenceData: {
                      createRequest: {
                        requestId: makeId('meet'),
                        conferenceSolutionKey: { type: 'hangoutsMeet' },
                      },
                    },
                  }
                : {}),
            },
          });

          googleEventId = insertRes.data.id || undefined;
          googleCalendarAccount = creatorKey;
          googleHtmlLink = insertRes.data.htmlLink || undefined;
          meetLink =
            insertRes.data.hangoutLink ||
            insertRes.data.conferenceData?.entryPoints?.find((e) => e.uri)?.uri ||
            undefined;
          googleSyncStatus = 'synced';
        } catch (err) {
          console.error('Google Calendar insert failed (saved locally):', err);
          googleSyncStatus = 'error';
        }
      }
    }

    const events = await kv_getCalendarEvents();
    const item: CalendarEventItem = {
      id: makeId('cal'),
      title,
      date,
      time,
      category,
      assignee,
      projectId: body.projectId ? String(body.projectId) : undefined,
      notes,
      location,
      googleEventId,
      googleCalendarAccount,
      googleHtmlLink,
      meetLink,
      attendees: attendeesList.length > 0 ? attendeesList : undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    events.push(item);
    await kv_setCalendarEvents(events);
    return NextResponse.json({ event: item, events, googleSyncStatus }, { status: 201 });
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
    if (body.location !== undefined) ev.location = body.location ? String(body.location).trim() : undefined;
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
    const target = events.find((e) => e.id === id);
    if (target?.googleEventId && target.googleCalendarAccount) {
      const calClient = await getCalendarClientForAdvisor(target.googleCalendarAccount);
      if (calClient && calClient.capabilities.calendar) {
        await calClient.calendar.events
          .delete({ calendarId: 'primary', eventId: target.googleEventId })
          .catch(() => {});
      }
    }
    const next = events.filter((e) => e.id !== id);
    await kv_setCalendarEvents(next);
    return NextResponse.json({ events: next }, { status: 200 });
  } catch (err) {
    console.error('DELETE /api/calendar error:', err);
    return NextResponse.json({ error: 'Failed to delete event' }, { status: 500 });
  }
}
