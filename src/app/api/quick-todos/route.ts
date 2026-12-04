import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getQuickTodos, kv_setQuickTodos } from '@/lib/kv';
import { makeId } from '@/types/projects';
import type { QuickTodoItem } from '@/types/cms';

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

    const todos = await kv_getQuickTodos();
    const item: QuickTodoItem = {
      id: makeId('qtodo'),
      title,
      assignee,
      dueDate: body.dueDate ? String(body.dueDate).slice(0, 10) : undefined,
      completed: false,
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
    const next = todos.filter((t) => t.id !== id);
    await kv_setQuickTodos(next);
    return NextResponse.json({ todos: next }, { status: 200 });
  } catch (err) {
    console.error('DELETE /api/quick-todos error:', err);
    return NextResponse.json({ error: 'Failed to delete to-do' }, { status: 500 });
  }
}

