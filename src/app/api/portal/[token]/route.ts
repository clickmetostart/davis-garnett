import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import { kv_resolvePortalToken, kv_saveProject } from '@/lib/kv';
import { getAdvisorByOwner, PORTAL_CONFIG } from '@/lib/portalConfig';
import { makeId, stripProjectForClient } from '@/types/projects';

function pinCookieName(token: string): string {
  const hash = crypto.createHash('sha256').update(token).digest('hex').slice(0, 12);
  return `dg_portal_pin_${hash}`;
}

function isPortalExpired(expiresAt?: string): boolean {
  if (!expiresAt) return false;
  const today = new Date().toISOString().slice(0, 10);
  return today > expiresAt.slice(0, 10);
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const project = await kv_resolvePortalToken(token);

  if (!project) {
    return NextResponse.json(
      {
        accessDenied: true,
        reason: 'invalid',
        advisors: PORTAL_CONFIG.advisors,
      },
      { status: 404 }
    );
  }

  if (project.access.status !== 'active' || isPortalExpired(project.access.expiresAt)) {
    const reason = isPortalExpired(project.access.expiresAt)
      ? 'expired'
      : project.access.status;
    return NextResponse.json(
      {
        accessDenied: true,
        reason,
        advisors: getAdvisorByOwner(project.ownerAgent),
      },
      { status: 403 }
    );
  }

  if (project.access.pin) {
    const cookieStore = await cookies();
    const pinCookie = cookieStore.get(pinCookieName(token));
    if (!pinCookie || pinCookie.value !== project.access.pin) {
      return NextResponse.json(
        {
          pinRequired: true,
          projectTitle: project.title,
          clientName: project.clientName,
          advisors: getAdvisorByOwner(project.ownerAgent),
        },
        { status: 200 }
      );
    }
  }

  const now = new Date().toISOString();
  project.access.lastClientVisitAt = now;
  await kv_saveProject(project);

  return NextResponse.json(
    {
      project: stripProjectForClient(project),
      advisors: getAdvisorByOwner(project.ownerAgent),
    },
    { status: 200 }
  );
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const project = await kv_resolvePortalToken(token);

  if (!project || project.access.status !== 'active' || isPortalExpired(project.access.expiresAt)) {
    return NextResponse.json(
      { error: 'This client portal link is inactive.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const action = body.action as string;

    if (action === 'verify_pin') {
      const submittedPin = String(body.pin || '').trim();
      if (!project.access.pin || submittedPin !== project.access.pin) {
        return NextResponse.json({ error: 'Incorrect PIN. Please try again.' }, { status: 401 });
      }
      const res = NextResponse.json(
        {
          project: stripProjectForClient(project),
          advisors: getAdvisorByOwner(project.ownerAgent),
        },
        { status: 200 }
      );
      res.cookies.set(pinCookieName(token), project.access.pin, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    if (project.access.pin) {
      const cookieStore = await cookies();
      const pinCookie = cookieStore.get(pinCookieName(token));
      if (!pinCookie || pinCookie.value !== project.access.pin) {
        return NextResponse.json({ error: 'PIN verification required.' }, { status: 401 });
      }
    }

    const now = new Date().toISOString();

    if (action === 'toggle_todo') {
      const list = project.todoLists.find((l) => l.id === body.listId && !l.archived);
      const item = list?.items.find((it) => it.id === body.itemId);
      if (!list || !item || !list.visibleToClient || !item.visibleToClient || !item.clientCanCheck) {
        return NextResponse.json(
          { error: 'This task cannot be updated from the client portal.' },
          { status: 403 }
        );
      }

      item.completed = !item.completed;
      item.completedBy = item.completed ? project.clientName : undefined;
      item.completedAt = item.completed ? now : undefined;

      project.recentClientActivity.unshift({
        id: makeId('act'),
        type: item.completed ? 'todo_checked' : 'todo_unchecked',
        actorName: project.clientName,
        summary: `${project.clientName} ${item.completed ? 'completed' : 'reopened'} "${item.title}"`,
        targetUrl: `/clickme/projects/${project.id}`,
        createdAt: now,
      });
      project.recentClientActivity = project.recentClientActivity.slice(0, 25);
      project.access.lastClientVisitAt = now;
      project.updatedAt = now;

      await kv_saveProject(project);
      return NextResponse.json(
        { project: stripProjectForClient(project) },
        { status: 200 }
      );
    }

    if (action === 'add_comment') {
      const text = String(body.body || '').trim();
      if (!text) {
        return NextResponse.json({ error: 'Comment text is required.' }, { status: 400 });
      }
      const authorName = String(body.authorName || project.clientName).trim() || project.clientName;

      if (body.targetType === 'message') {
        const msg = project.messages.find((m) => m.id === body.targetId);
        if (!msg || !msg.visibleToClient) {
          return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
        }
        msg.comments.push({
          id: makeId('cmt'),
          authorName,
          authorRole: 'client',
          body: text,
          visibleToClient: true,
          createdAt: now,
        });
        project.recentClientActivity.unshift({
          id: makeId('act'),
          type: 'comment_added',
          actorName: authorName,
          summary: `${authorName} replied on "${msg.title}"`,
          targetUrl: `/clickme/projects/${project.id}`,
          createdAt: now,
        });
      } else {
        const list = project.todoLists.find((l) => l.id === body.listId && !l.archived);
        const item = list?.items.find((it) => it.id === body.targetId);
        if (!list || !item || !list.visibleToClient || !item.visibleToClient) {
          return NextResponse.json({ error: 'To-do not found.' }, { status: 404 });
        }
        item.comments.push({
          id: makeId('cmt'),
          authorName,
          authorRole: 'client',
          body: text,
          visibleToClient: true,
          createdAt: now,
        });
        project.recentClientActivity.unshift({
          id: makeId('act'),
          type: 'comment_added',
          actorName: authorName,
          summary: `${authorName} commented on "${item.title}"`,
          targetUrl: `/clickme/projects/${project.id}`,
          createdAt: now,
        });
      }

      project.recentClientActivity = project.recentClientActivity.slice(0, 25);
      project.access.lastClientVisitAt = now;
      project.updatedAt = now;
      await kv_saveProject(project);

      return NextResponse.json(
        { project: stripProjectForClient(project) },
        { status: 200 }
      );
    }

    if (action === 'rate_home_tour') {
      const tour = (project.homeTours || []).find((t) => t.id === body.tourId);
      if (!tour || !tour.visibleToClient) {
        return NextResponse.json({ error: 'Home tour not found.' }, { status: 404 });
      }
      if (body.rating !== undefined) {
        tour.rating = Math.min(5, Math.max(1, Number(body.rating))) as 1 | 2 | 3 | 4 | 5;
      }
      if (body.status === 'Favorite' || body.status === 'Maybe' || body.status === 'Pass') {
        tour.status = body.status;
      }
      if (body.notes !== undefined) {
        tour.notes = String(body.notes).trim() || undefined;
      }

      const actorName = String(body.actorName || project.clientName || 'Client').trim();
      const now = new Date().toISOString();
      project.recentClientActivity.unshift({
        id: makeId('act'),
        type: 'tour_rated',
        actorName,
        summary: `${actorName} rated ${tour.address} (${tour.rating}/5 · ${tour.status})`,
        targetUrl: `/clickme/projects/${project.id}?tab=tours`,
        createdAt: now,
      });
      project.recentClientActivity = project.recentClientActivity.slice(0, 25);
      project.access.lastClientVisitAt = now;
      project.updatedAt = now;
      await kv_saveProject(project);

      return NextResponse.json(
        { project: stripProjectForClient(project) },
        { status: 200 }
      );
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('POST /api/portal/[token] error:', error);
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
  }
}

