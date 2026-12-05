import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { getCalendarClientForAdvisor } from '@/lib/googleWorkspace';
import type { GmailAdvisorKey } from '@/lib/kv';

export interface GoogleCalendarEventItem {
  id: string;
  googleEventId: string;
  iCalUID?: string;
  account: GmailAdvisorKey;
  title: string;
  date: string;
  time?: string;
  endTime?: string;
  allDay: boolean;
  location?: string;
  description?: string;
  colorId?: string;
  htmlLink?: string;
  meetLink?: string;
  assignee: 'mark' | 'rachael' | 'both';
  attendees: Array<{
    email: string;
    displayName?: string;
    responseStatus?: string;
  }>;
}

function formatIsoTime(iso?: string | null): string | undefined {
  if (!iso) return undefined;
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return undefined;
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'America/New_York',
    });
  } catch {
    return undefined;
  }
}

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const now = new Date();
    const defaultMin = new Date(now.getTime() - 30 * 86400_000).toISOString();
    const defaultMax = new Date(now.getTime() + 60 * 86400_000).toISOString();
    const timeMin = searchParams.get('timeMin') || defaultMin;
    const timeMax = searchParams.get('timeMax') || defaultMax;

    const connectedAccounts: GmailAdvisorKey[] = [];
    const missingCalendarScopeAccounts: GmailAdvisorKey[] = [];
    const mergedByKey = new Map<string, GoogleCalendarEventItem>();

    await Promise.all(
      (['mark', 'rachael'] as const).map(async (key) => {
        const client = await getCalendarClientForAdvisor(key);
        if (!client) return;
        if (!client.capabilities.calendar) {
          missingCalendarScopeAccounts.push(key);
          return;
        }
        connectedAccounts.push(key);

        try {
          const listRes = await client.calendar.events.list({
            calendarId: 'primary',
            timeMin,
            timeMax,
            singleEvents: true,
            orderBy: 'startTime',
            maxResults: 100,
          });

          const items = listRes.data.items || [];
          for (const ev of items) {
            if (!ev.id || ev.status === 'cancelled') continue;
            const startIso = ev.start?.dateTime || ev.start?.date || '';
            const date = startIso.slice(0, 10);
            if (!date) continue;
            const allDay = Boolean(ev.start?.date && !ev.start?.dateTime);

            const attendees = (ev.attendees || [])
              .filter((a) => a.email)
              .map((a) => ({
                email: String(a.email).toLowerCase(),
                displayName: a.displayName || undefined,
                responseStatus: a.responseStatus || undefined,
              }));

            const hasMark =
              key === 'mark' || attendees.some((a) => a.email.includes('mark@davisgarnettsells'));
            const hasRachael =
              key === 'rachael' ||
              attendees.some((a) => a.email.includes('rachael@davisgarnettsells'));
            const assignee: 'mark' | 'rachael' | 'both' =
              hasMark && hasRachael ? 'both' : key;

            const dedupeKey = ev.iCalUID ? `${ev.iCalUID}::${date}` : `${key}::${ev.id}`;
            const existing = mergedByKey.get(dedupeKey);
            if (existing) {
              existing.assignee = 'both';
              continue;
            }

            const meetLink =
              ev.hangoutLink ||
              ev.conferenceData?.entryPoints?.find((e) => e.uri)?.uri ||
              undefined;

            mergedByKey.set(dedupeKey, {
              id: `gcal-${key}-${ev.id}`,
              googleEventId: ev.id,
              iCalUID: ev.iCalUID || undefined,
              account: key,
              title: ev.summary || '(Untitled Google Event)',
              date,
              time: allDay ? undefined : formatIsoTime(ev.start?.dateTime),
              endTime: allDay ? undefined : formatIsoTime(ev.end?.dateTime),
              allDay,
              location: ev.location || undefined,
              description: ev.description || undefined,
              colorId: ev.colorId || undefined,
              htmlLink: ev.htmlLink || undefined,
              meetLink,
              assignee,
              attendees,
            });
          }
        } catch (err) {
          console.error(`Google Calendar fetch failed for ${key}:`, err);
        }
      })
    );

    return NextResponse.json(
      {
        ok: true,
        events: Array.from(mergedByKey.values()),
        connectedAccounts,
        missingCalendarScopeAccounts,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('GET /api/google/calendar error:', err);
    return NextResponse.json({ error: 'Failed to load Google Calendar' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const account: GmailAdvisorKey = body.account === 'rachael' ? 'rachael' : 'mark';
    const googleEventId = String(body.googleEventId || '').trim();
    const addAttendeeEmail = String(body.addAttendeeEmail || '').trim().toLowerCase();

    if (!googleEventId || !addAttendeeEmail) {
      return NextResponse.json(
        { error: 'googleEventId and addAttendeeEmail are required' },
        { status: 400 }
      );
    }

    const client = await getCalendarClientForAdvisor(account);
    if (!client || !client.capabilities.calendar) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error: 'Google Calendar permission is not enabled for this advisor yet.',
        },
        { status: 403 }
      );
    }

    const existing = await client.calendar.events.get({
      calendarId: 'primary',
      eventId: googleEventId,
    });
    const currentAttendees = existing.data.attendees || [];
    if (!currentAttendees.some((a) => a.email?.toLowerCase() === addAttendeeEmail)) {
      currentAttendees.push({ email: addAttendeeEmail });
    }

    const patched = await client.calendar.events.patch({
      calendarId: 'primary',
      eventId: googleEventId,
      sendUpdates: 'all',
      requestBody: { attendees: currentAttendees },
    });

    return NextResponse.json({ ok: true, event: patched.data }, { status: 200 });
  } catch (err: any) {
    console.error('PATCH /api/google/calendar error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to invite attendee to Google Calendar event' },
      { status: 500 }
    );
  }
}

