import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getAgentSession } from '@/lib/auth';
import {
  kv_deleteProject,
  kv_getProject,
  kv_rotatePortalToken,
  kv_saveProject,
} from '@/lib/kv';
import {
  buildFloridaContractDeadlines,
  makeId,
  PROJECT_STAGES,
} from '@/types/projects';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await kv_getProject(id);
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json({ project }, { status: 200 });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await kv_getProject(id);
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  try {
    const body = await req.json();
    const now = new Date().toISOString();
    const action = body.action as string | undefined;

    if (!action || action === 'update_meta') {
      if (body.title !== undefined) project.title = String(body.title).trim() || project.title;
      if (body.clientName !== undefined) project.clientName = String(body.clientName).trim() || project.clientName;
      if (body.clientEmail !== undefined) project.clientEmail = String(body.clientEmail).trim() || undefined;
      if (body.clientPhone !== undefined) project.clientPhone = String(body.clientPhone).trim() || undefined;
      if (body.propertyAddress !== undefined) project.propertyAddress = String(body.propertyAddress).trim() || undefined;
      if (body.status !== undefined) project.status = body.status;
      if (body.ownerAgent !== undefined) project.ownerAgent = body.ownerAgent;
      if (body.stage !== undefined) {
        const validStages = PROJECT_STAGES[project.type] || PROJECT_STAGES.internal;
        if (validStages.includes(body.stage)) project.stage = body.stage;
      }
      if (body.contractSignedDate !== undefined) {
        project.contractSignedDate = body.contractSignedDate ? String(body.contractSignedDate).slice(0, 10) : undefined;
      }
    } else if (action === 'add_list') {
      const title = String(body.title || '').trim();
      if (!title) return NextResponse.json({ error: 'List title required' }, { status: 400 });
      project.todoLists.push({
        id: makeId('list'),
        title,
        description: body.description ? String(body.description).trim() : undefined,
        position: project.todoLists.length,
        visibleToClient: Boolean(body.visibleToClient),
        archived: false,
        items: [],
      });
    } else if (action === 'update_list') {
      const list = project.todoLists.find((l) => l.id === body.listId);
      if (!list) return NextResponse.json({ error: 'List not found' }, { status: 404 });
      if (body.title !== undefined) list.title = String(body.title).trim() || list.title;
      if (body.description !== undefined) list.description = String(body.description).trim() || undefined;
      if (body.visibleToClient !== undefined) list.visibleToClient = Boolean(body.visibleToClient);
      if (body.archived !== undefined) list.archived = Boolean(body.archived);
    } else if (action === 'delete_list') {
      project.todoLists = project.todoLists.filter((l) => l.id !== body.listId);
    } else if (action === 'add_todo') {
      const list = project.todoLists.find((l) => l.id === body.listId) || project.todoLists[0];
      if (!list) return NextResponse.json({ error: 'List not found' }, { status: 404 });
      const title = String(body.title || '').trim();
      if (!title) return NextResponse.json({ error: 'To-do title required' }, { status: 400 });
      const visibleToClient = Boolean(body.visibleToClient);
      list.items.push({
        id: makeId('todo'),
        title,
        notes: body.notes ? String(body.notes) : undefined,
        completed: false,
        assignee: body.assignee || 'unassigned',
        dueDate: body.dueDate ? String(body.dueDate).slice(0, 10) : undefined,
        visibleToClient,
        clientCanCheck: Boolean(body.clientCanCheck),
        comments: [],
        createdAt: now,
      });
      if (visibleToClient && list.visibleToClient) {
        project.lastClientUpdateAt = now;
      }
    } else if (action === 'update_todo' || action === 'toggle_todo') {
      const list = project.todoLists.find((l) => l.id === body.listId);
      const item = list?.items.find((it) => it.id === body.itemId);
      if (!list || !item) return NextResponse.json({ error: 'To-do not found' }, { status: 404 });

      if (action === 'toggle_todo') {
        item.completed = body.completed !== undefined ? Boolean(body.completed) : !item.completed;
        item.completedBy = item.completed ? session.displayName : undefined;
        item.completedAt = item.completed ? now : undefined;
      } else {
        if (body.title !== undefined) item.title = String(body.title).trim() || item.title;
        if (body.notes !== undefined) item.notes = String(body.notes);
        if (body.assignee !== undefined) item.assignee = body.assignee;
        if (body.dueDate !== undefined) item.dueDate = body.dueDate ? String(body.dueDate).slice(0, 10) : undefined;
        if (body.visibleToClient !== undefined) {
          item.visibleToClient = Boolean(body.visibleToClient);
          if (item.visibleToClient && list.visibleToClient) {
            project.lastClientUpdateAt = now;
          }
        }
        if (body.clientCanCheck !== undefined) item.clientCanCheck = Boolean(body.clientCanCheck);
        if (body.completed !== undefined) {
          item.completed = Boolean(body.completed);
          item.completedBy = item.completed ? session.displayName : undefined;
          item.completedAt = item.completed ? now : undefined;
        }
      }
    } else if (action === 'delete_todo') {
      const list = project.todoLists.find((l) => l.id === body.listId);
      if (!list) return NextResponse.json({ error: 'List not found' }, { status: 404 });
      list.items = list.items.filter((it) => it.id !== body.itemId);
    } else if (action === 'add_todo_comment') {
      const list = project.todoLists.find((l) => l.id === body.listId);
      const item = list?.items.find((it) => it.id === body.itemId);
      if (!list || !item) return NextResponse.json({ error: 'To-do not found' }, { status: 404 });
      const text = String(body.body || '').trim();
      if (!text) return NextResponse.json({ error: 'Comment text required' }, { status: 400 });
      const visibleToClient = Boolean(body.visibleToClient);
      item.comments.push({
        id: makeId('cmt'),
        authorName: session.displayName,
        authorRole: 'agent',
        body: text,
        visibleToClient,
        createdAt: now,
      });
      if (visibleToClient && list.visibleToClient && item.visibleToClient) {
        project.lastClientUpdateAt = now;
      }
    } else if (action === 'toggle_comment_visibility') {
      const list = project.todoLists.find((l) => l.id === body.listId);
      const item = list?.items.find((it) => it.id === body.itemId);
      const cmt = item?.comments.find((c) => c.id === body.commentId);
      if (!cmt) return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
      cmt.visibleToClient = !cmt.visibleToClient;
      if (cmt.visibleToClient) project.lastClientUpdateAt = now;
    } else if (action === 'delete_todo_comment') {
      const list = project.todoLists.find((l) => l.id === body.listId);
      const item = list?.items.find((it) => it.id === body.itemId);
      if (!item) return NextResponse.json({ error: 'To-do not found' }, { status: 404 });
      item.comments = item.comments.filter((c) => c.id !== body.commentId);
    } else if (action === 'add_message') {
      const title = String(body.title || '').trim();
      const msgBody = String(body.body || '').trim();
      if (!title || !msgBody) {
        return NextResponse.json({ error: 'Message title and body required' }, { status: 400 });
      }
      const visibleToClient = Boolean(body.visibleToClient);
      project.messages.unshift({
        id: makeId('msg'),
        title,
        category: body.category || 'Update',
        body: msgBody,
        authorName: session.displayName,
        visibleToClient,
        pinned: Boolean(body.pinned),
        comments: [],
        createdAt: now,
      });
      if (visibleToClient) project.lastClientUpdateAt = now;
    } else if (action === 'update_message') {
      const msg = project.messages.find((m) => m.id === body.messageId);
      if (!msg) return NextResponse.json({ error: 'Message not found' }, { status: 404 });
      if (body.title !== undefined) msg.title = String(body.title).trim() || msg.title;
      if (body.body !== undefined) msg.body = String(body.body);
      if (body.category !== undefined) msg.category = body.category;
      if (body.pinned !== undefined) msg.pinned = Boolean(body.pinned);
      if (body.visibleToClient !== undefined) {
        msg.visibleToClient = Boolean(body.visibleToClient);
        if (msg.visibleToClient) project.lastClientUpdateAt = now;
      }
    } else if (action === 'delete_message') {
      project.messages = project.messages.filter((m) => m.id !== body.messageId);
    } else if (action === 'add_message_comment') {
      const msg = project.messages.find((m) => m.id === body.messageId);
      if (!msg) return NextResponse.json({ error: 'Message not found' }, { status: 404 });
      const text = String(body.body || '').trim();
      if (!text) return NextResponse.json({ error: 'Comment text required' }, { status: 400 });
      const visibleToClient = Boolean(body.visibleToClient);
      msg.comments.push({
        id: makeId('cmt'),
        authorName: session.displayName,
        authorRole: 'agent',
        body: text,
        visibleToClient,
        createdAt: now,
      });
      if (visibleToClient && msg.visibleToClient) project.lastClientUpdateAt = now;
    } else if (action === 'add_milestone') {
      const title = String(body.title || '').trim();
      const date = String(body.date || '').slice(0, 10);
      if (!title || !date) {
        return NextResponse.json({ error: 'Milestone title and date required' }, { status: 400 });
      }
      project.milestones.push({
        id: makeId('ms'),
        title,
        date,
        notes: body.notes ? String(body.notes) : undefined,
        visibleToClient: Boolean(body.visibleToClient),
        completed: Boolean(body.completed),
      });
      project.milestones.sort((a, b) => a.date.localeCompare(b.date));
    } else if (action === 'update_milestone') {
      const ms = project.milestones.find((m) => m.id === body.milestoneId);
      if (!ms) return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
      if (body.title !== undefined) ms.title = String(body.title).trim() || ms.title;
      if (body.date !== undefined) ms.date = String(body.date).slice(0, 10);
      if (body.notes !== undefined) ms.notes = String(body.notes);
      if (body.visibleToClient !== undefined) ms.visibleToClient = Boolean(body.visibleToClient);
      if (body.completed !== undefined) ms.completed = Boolean(body.completed);
      project.milestones.sort((a, b) => a.date.localeCompare(b.date));
    } else if (action === 'delete_milestone') {
      project.milestones = project.milestones.filter((m) => m.id !== body.milestoneId);
    } else if (action === 'apply_contract_deadlines') {
      const signed = String(body.contractSignedDate || '').slice(0, 10);
      const generated = buildFloridaContractDeadlines(signed);
      if (generated.length === 0) {
        return NextResponse.json({ error: 'Valid YYYY-MM-DD contract signed date required' }, { status: 400 });
      }
      project.contractSignedDate = signed;
      project.milestones = [...project.milestones, ...generated].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
    } else if (action === 'add_doc') {
      const title = String(body.title || '').trim();
      const url = String(body.url || '').trim();
      if (!title || !url) return NextResponse.json({ error: 'Doc title and URL required' }, { status: 400 });
      project.docLinks.unshift({
        id: makeId('doc'),
        title,
        url,
        category: body.category || 'Other',
        notes: body.notes ? String(body.notes) : undefined,
        visibleToClient: Boolean(body.visibleToClient),
        createdAt: now,
      });
    } else if (action === 'update_doc') {
      const doc = project.docLinks.find((d) => d.id === body.docId);
      if (!doc) return NextResponse.json({ error: 'Document link not found' }, { status: 404 });
      if (body.title !== undefined) doc.title = String(body.title).trim() || doc.title;
      if (body.url !== undefined) doc.url = String(body.url).trim() || doc.url;
      if (body.category !== undefined) doc.category = body.category;
      if (body.notes !== undefined) doc.notes = String(body.notes);
      if (body.visibleToClient !== undefined) doc.visibleToClient = Boolean(body.visibleToClient);
    } else if (action === 'delete_doc') {
      project.docLinks = project.docLinks.filter((d) => d.id !== body.docId);
    } else if (action === 'add_contact') {
      const role = String(body.role || '').trim();
      const name = String(body.name || '').trim();
      if (!role || !name) return NextResponse.json({ error: 'Role and name required' }, { status: 400 });
      project.dealTeam.push({
        id: makeId('ctc'),
        role,
        name,
        company: body.company ? String(body.company).trim() : undefined,
        phone: body.phone ? String(body.phone).trim() : undefined,
        email: body.email ? String(body.email).trim() : undefined,
        visibleToClient: Boolean(body.visibleToClient),
      });
    } else if (action === 'update_contact') {
      const ctc = project.dealTeam.find((c) => c.id === body.contactId);
      if (!ctc) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      if (body.visibleToClient !== undefined) ctc.visibleToClient = Boolean(body.visibleToClient);
      if (body.role !== undefined) ctc.role = String(body.role).trim() || ctc.role;
      if (body.name !== undefined) ctc.name = String(body.name).trim() || ctc.name;
      if (body.company !== undefined) ctc.company = String(body.company).trim() || undefined;
      if (body.phone !== undefined) ctc.phone = String(body.phone).trim() || undefined;
      if (body.email !== undefined) ctc.email = String(body.email).trim() || undefined;
    } else if (action === 'delete_contact') {
      project.dealTeam = project.dealTeam.filter((c) => c.id !== body.contactId);
    } else if (action === 'add_call_log') {
      const note = String(body.note || '').trim();
      if (!note) return NextResponse.json({ error: 'Note text required' }, { status: 400 });
      project.callLog.unshift({
        id: makeId('call'),
        authorName: session.displayName,
        note,
        createdAt: now,
      });
    } else if (action === 'delete_call_log') {
      project.callLog = project.callLog.filter((c) => c.id !== body.callId);
    } else if (action === 'add_home_tour') {
      const address = String(body.address || '').trim();
      if (!address) return NextResponse.json({ error: 'Address required' }, { status: 400 });
      if (!Array.isArray(project.homeTours)) project.homeTours = [];
      const ratingNum = Math.min(5, Math.max(1, Number(body.rating || 4))) as 1 | 2 | 3 | 4 | 5;
      project.homeTours.unshift({
        id: makeId('tour'),
        address,
        price: body.price ? String(body.price).trim() : undefined,
        dateVisited: body.dateVisited ? String(body.dateVisited).slice(0, 10) : now.slice(0, 10),
        rating: ratingNum,
        status:
          body.status === 'Favorite' || body.status === 'Maybe' || body.status === 'Pass'
            ? body.status
            : 'Maybe',
        notes: body.notes ? String(body.notes).trim() : undefined,
        visibleToClient: Boolean(body.visibleToClient),
        createdAt: now,
      });
    } else if (action === 'update_home_tour') {
      const tour = (project.homeTours || []).find((t) => t.id === body.tourId);
      if (!tour) return NextResponse.json({ error: 'Tour not found' }, { status: 404 });
      if (body.visibleToClient !== undefined) tour.visibleToClient = Boolean(body.visibleToClient);
      if (body.rating !== undefined) {
        tour.rating = Math.min(5, Math.max(1, Number(body.rating))) as 1 | 2 | 3 | 4 | 5;
      }
      if (body.status === 'Favorite' || body.status === 'Maybe' || body.status === 'Pass') {
        tour.status = body.status;
      }
      if (body.notes !== undefined) tour.notes = String(body.notes).trim() || undefined;
    } else if (action === 'delete_home_tour') {
      project.homeTours = (project.homeTours || []).filter((t) => t.id !== body.tourId);
    } else if (action === 'add_seller_pulse') {
      const weekOf = String(body.weekOf || '').trim() || `Week of ${now.slice(0, 10)}`;
      if (!Array.isArray(project.sellerPulses)) project.sellerPulses = [];
      project.sellerPulses.unshift({
        id: makeId('pulse'),
        weekOf,
        showingsCount: Math.max(0, Number(body.showingsCount || 0)),
        onlineViews: body.onlineViews !== undefined ? Math.max(0, Number(body.onlineViews)) : undefined,
        feedbackSummary: String(body.feedbackSummary || '').trim(),
        marketingActions: String(body.marketingActions || '').trim(),
        nextSteps: String(body.nextSteps || '').trim(),
        visibleToClient: Boolean(body.visibleToClient),
        createdAt: now,
      });
    } else if (action === 'update_seller_pulse') {
      const pulse = (project.sellerPulses || []).find((s) => s.id === body.pulseId);
      if (!pulse) return NextResponse.json({ error: 'Seller pulse not found' }, { status: 404 });
      if (body.visibleToClient !== undefined) pulse.visibleToClient = Boolean(body.visibleToClient);
    } else if (action === 'delete_seller_pulse') {
      project.sellerPulses = (project.sellerPulses || []).filter((s) => s.id !== body.pulseId);
    } else if (action === 'update_access') {
      if (body.status === 'active' || body.status === 'paused' || body.status === 'revoked') {
        project.access.status = body.status;
      }
      if (body.pin !== undefined) {
        const cleanPin = String(body.pin || '').trim();
        project.access.pin = cleanPin || undefined;
      }
      if (body.expiresAt !== undefined) {
        const cleanExp = String(body.expiresAt || '').trim();
        project.access.expiresAt = cleanExp ? cleanExp.slice(0, 10) : undefined;
      }
    } else if (action === 'regenerate_token') {
      const oldToken = project.access.shareToken;
      const newToken = crypto.randomBytes(24).toString('base64url');
      await kv_rotatePortalToken(project.id, oldToken, newToken);
      project.access.shareToken = newToken;
      if (project.access.status === 'revoked') {
        project.access.status = 'active';
      }
    }

    project.lastAgentTouchAt = now;
    project.updatedAt = now;
    await kv_saveProject(project);

    return NextResponse.json({ project }, { status: 200 });
  } catch (error) {
    console.error('PATCH /api/projects/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update project' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  await kv_deleteProject(id);
  return NextResponse.json({ success: true }, { status: 200 });
}

