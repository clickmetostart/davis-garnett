import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  ensureGoogleTaskList,
  getTasksClientForAdvisor,
} from '@/lib/googleWorkspace';
import { kv_getQuickTodos, kv_setQuickTodos, type GmailAdvisorKey } from '@/lib/kv';
import { makeId } from '@/types/projects';
import type { QuickTodoItem } from '@/types/cms';

function targetAdvisorsForAssignee(assignee: 'mark' | 'rachael' | 'both'): GmailAdvisorKey[] {
  if (assignee === 'mark') return ['mark'];
  if (assignee === 'rachael') return ['rachael'];
  return ['mark', 'rachael'];
}

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const todos = await kv_getQuickTodos();
  return NextResponse.json({ todos }, { status: 200 });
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
    const assignee =
      body.assignee === 'mark' || body.assignee === 'rachael' || body.assignee === 'both'
        ? body.assignee
        : session.agentKey === 'mark'
        ? 'mark'
        : session.agentKey === 'rachael'
        ? 'rachael'
        : 'both';

    const dueDate = body.dueDate ? String(body.dueDate).slice(0, 10) : undefined;
    const googleTaskIds: NonNullable<QuickTodoItem['googleTaskIds']> = {};

    await Promise.all(
      targetAdvisorsForAssignee(assignee).map(async (key) => {
        try {
          const client = await getTasksClientForAdvisor(key);
          if (!client || !client.capabilities.tasks) return;
          const listId = await ensureGoogleTaskList(client.tasks);
          const inserted = await client.tasks.tasks.insert({
            tasklist: listId,
            requestBody: {
              title,
              status: 'needsAction',
              ...(dueDate ? { due: `${dueDate}T00:00:00.000Z` } : {}),
            },
          });
          if (inserted.data.id) {
            googleTaskIds[key] = { taskListId: listId, taskId: inserted.data.id };
          }
        } catch {
          // non-blocking
        }
      })
    );

    const todos = await kv_getQuickTodos();
    const item: QuickTodoItem = {
      id: makeId('qtodo'),
      title,
      assignee,
      dueDate,
      completed: false,
      ...(Object.keys(googleTaskIds).length > 0 ? { googleTaskIds } : {}),
      createdAt: new Date().toISOString(),
    };
    todos.unshift(item);
    await kv_setQuickTodos(todos);
    return NextResponse.json({ todo: item, todos }, { status: 201 });
  } catch (err) {
    console.error('POST /api/quick-todos error:', err);
    return NextResponse.json({ error: 'Failed to create to-do' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const todos = await kv_getQuickTodos();
    const item = todos.find((t) => t.id === body.id);
    if (!item) {
      return NextResponse.json({ error: 'To-do not found' }, { status: 404 });
    }
    if (body.completed !== undefined) item.completed = Boolean(body.completed);
    if (body.title !== undefined) item.title = String(body.title).trim() || item.title;
    if (body.dueDate !== undefined) {
      item.dueDate = body.dueDate ? String(body.dueDate).slice(0, 10) : undefined;
    }
    if (body.assignee === 'mark' || body.assignee === 'rachael' || body.assignee === 'both') {
      item.assignee = body.assignee;
    }

    if (item.googleTaskIds) {
      await Promise.all(
        (['mark', 'rachael'] as const).map(async (key) => {
          const ref = item.googleTaskIds?.[key];
          if (!ref?.taskId) return;
          try {
            const client = await getTasksClientForAdvisor(key);
            if (!client || !client.capabilities.tasks) return;
            await client.tasks.tasks.patch({
              tasklist: ref.taskListId || '@default',
              task: ref.taskId,
              requestBody: {
                title: item.title,
                status: item.completed ? 'completed' : 'needsAction',
                ...(item.dueDate ? { due: `${item.dueDate}T00:00:00.000Z` } : {}),
              },
            });
          } catch {
            // non-blocking
          }
        })
      );
    }

    await kv_setQuickTodos(todos);
    return NextResponse.json({ todo: item, todos }, { status: 200 });
  } catch (err) {
    console.error('PATCH /api/quick-todos error:', err);
    return NextResponse.json({ error: 'Failed to update to-do' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get('id');
    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = body?.id;
    }
    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }
    const todos = await kv_getQuickTodos();
    const target = todos.find((t) => t.id === id);
    if (target?.googleTaskIds) {
      await Promise.all(
        (['mark', 'rachael'] as const).map(async (key) => {
          const ref = target.googleTaskIds?.[key];
          if (!ref?.taskId) return;
          try {
            const client = await getTasksClientForAdvisor(key);
            if (!client || !client.capabilities.tasks) return;
            await client.tasks.tasks.delete({
              tasklist: ref.taskListId || '@default',
              task: ref.taskId,
            });
          } catch {
            // non-blocking
          }
        })
      );
    }
    const next = todos.filter((t) => t.id !== id);
    await kv_setQuickTodos(next);
    return NextResponse.json({ todos: next }, { status: 200 });
  } catch (err) {
    console.error('DELETE /api/quick-todos error:', err);
    return NextResponse.json({ error: 'Failed to delete to-do' }, { status: 500 });
  }
}
