import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  ensureGoogleTaskList,
  getTasksClientForAdvisor,
  resolveGmailAdvisorKey,
} from '@/lib/googleWorkspace';
import {
  kv_getProject,
  kv_getProjectsIndex,
  kv_getQuickTodos,
  kv_setQuickTodos,
  type GmailAdvisorKey,
} from '@/lib/kv';
import { makeId } from '@/types/projects';

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const acc = searchParams.get('account');
    const targetKeys: GmailAdvisorKey[] =
      acc === 'both' ? ['mark', 'rachael'] : [resolveGmailAdvisorKey(session, acc)];

    const connectedAccounts: GmailAdvisorKey[] = [];
    const missingTasksScopeAccounts: GmailAdvisorKey[] = [];
    const lists: any[] = [];

    await Promise.all(
      targetKeys.map(async (key) => {
        const client = await getTasksClientForAdvisor(key);
        if (!client) return;
        if (!client.capabilities.tasks) {
          missingTasksScopeAccounts.push(key);
          return;
        }
        connectedAccounts.push(key);

        const tlRes = await client.tasks.tasklists.list({ maxResults: 30 });
        for (const tl of tlRes.data.items || []) {
          if (!tl.id) continue;
          const tRes = await client.tasks.tasks.list({
            tasklist: tl.id,
            showCompleted: false,
            maxResults: 50,
          });
          lists.push({
            account: key,
            id: tl.id,
            title: tl.title || 'Tasks',
            tasks: (tRes.data.items || []).map((t) => ({
              id: t.id,
              title: t.title || '',
              due: t.due ? t.due.slice(0, 10) : undefined,
              status: t.status,
            })),
          });
        }
      })
    );

    return NextResponse.json(
      { ok: true, lists, connectedAccounts, missingTasksScopeAccounts },
      { status: 200 }
    );
  } catch (err) {
    console.error('GET /api/google/tasks error:', err);
    return NextResponse.json({ error: 'Unable to load Google Tasks' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const requested = body.account;
    const targetKeys: GmailAdvisorKey[] =
      requested === 'both'
        ? ['mark', 'rachael']
        : [resolveGmailAdvisorKey(session, requested)];

    const clients: Array<{
      key: GmailAdvisorKey;
      tasks: NonNullable<Awaited<ReturnType<typeof getTasksClientForAdvisor>>>['tasks'];
    }> = [];

    for (const key of targetKeys) {
      const c = await getTasksClientForAdvisor(key);
      if (c && c.capabilities.tasks) {
        clients.push({ key, tasks: c.tasks });
      }
    }

    if (clients.length === 0) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error:
            'Google Tasks permission is not enabled yet. Click Connect / Enable Calendar, Tasks, Drive & Contacts.',
        },
        { status: 403 }
      );
    }

    const todos = await kv_getQuickTodos();
    const projectSummaries = await kv_getProjectsIndex();
    const activeProjects = (
      await Promise.all(
        projectSummaries
          .filter((p) => p.status === 'active')
          .map((p) => kv_getProject(p.id))
      )
    ).filter((p): p is NonNullable<typeof p> => Boolean(p));

    let pushedTodos = 0;
    let pulledTodos = 0;
    let updatedStatusCount = 0;
    let syncedProjectTasks = 0;

    for (const { key, tasks } of clients) {
      const portalListId = await ensureGoogleTaskList(tasks, 'Davis & Garnett Portal');

      // 1. Push unlinked Quick To-Dos for this advisor -> Google Tasks
      for (const qt of todos) {
        if (qt.assignee !== key && qt.assignee !== 'both') continue;
        if (qt.googleTaskIds?.[key]?.taskId) continue;
        if (qt.completed) continue;

        const created = await tasks.tasks.insert({
          tasklist: portalListId,
          requestBody: {
            title: qt.title,
            status: 'needsAction',
            ...(qt.dueDate ? { due: `${qt.dueDate}T00:00:00.000Z` } : {}),
          },
        });
        if (created.data.id) {
          qt.googleTaskIds = {
            ...(qt.googleTaskIds || {}),
            [key]: { taskListId: portalListId, taskId: created.data.id },
          };
          pushedTodos++;
        }
      }

      // 2. Pull status changes & new tasks from Google Tasks "Davis & Garnett Portal" -> ClickMe
      const gListRes = await tasks.tasks.list({
        tasklist: portalListId,
        showCompleted: true,
        showHidden: true,
        maxResults: 100,
      });
      const gTasks = gListRes.data.items || [];
      const gById = new Map(gTasks.filter((g) => g.id).map((g) => [g.id!, g]));
      const existingTitlesLower = new Set(todos.map((t) => t.title.trim().toLowerCase()));

      for (const qt of todos) {
        const ref = qt.googleTaskIds?.[key];
        if (!ref?.taskId) continue;
        const matched = gById.get(ref.taskId);
        if (!matched) continue;
        const gCompleted = matched.status === 'completed';
        if (gCompleted && !qt.completed) {
          qt.completed = true;
          updatedStatusCount++;
        } else if (!gCompleted && qt.completed) {
          await tasks.tasks
            .patch({
              tasklist: portalListId,
              task: ref.taskId,
              requestBody: { status: 'completed' },
            })
            .catch(() => {});
        }
      }

      for (const gt of gTasks) {
        if (!gt.id || !gt.title || gt.status === 'completed') continue;
        const alreadyLinked = todos.some((qt) => qt.googleTaskIds?.[key]?.taskId === gt.id);
        if (alreadyLinked) continue;
        if (existingTitlesLower.has(gt.title.trim().toLowerCase())) continue;

        todos.unshift({
          id: makeId('qtodo'),
          title: gt.title.trim(),
          assignee: key,
          dueDate: gt.due ? gt.due.slice(0, 10) : undefined,
          completed: false,
          googleTaskIds: { [key]: { taskListId: portalListId, taskId: gt.id } },
          createdAt: new Date().toISOString(),
        });
        existingTitlesLower.add(gt.title.trim().toLowerCase());
        pulledTodos++;
      }

      // 3. Push active Client Project open tasks -> dedicated Google Task Lists
      for (const proj of activeProjects) {
        if (proj.ownerAgent !== key && proj.ownerAgent !== 'both') continue;
        const openItems = (proj.todoLists || [])
          .filter((l) => !l.archived)
          .flatMap((l) => l.items || [])
          .filter((it) => !it.completed && it.title);
        if (openItems.length === 0) continue;

        const projListTitle = `D&G: ${proj.title.slice(0, 45)}`;
        const projListId = await ensureGoogleTaskList(tasks, projListTitle);
        const existingProjTasksRes = await tasks.tasks.list({
          tasklist: projListId,
          showCompleted: true,
          showHidden: true,
          maxResults: 100,
        });
        const existingProjTitles = new Set(
          (existingProjTasksRes.data.items || []).map((t) =>
            String(t.title || '').trim().toLowerCase()
          )
        );

        for (const it of openItems) {
          if (existingProjTitles.has(it.title.trim().toLowerCase())) continue;
          await tasks.tasks
            .insert({
              tasklist: projListId,
              requestBody: {
                title: it.title,
                status: 'needsAction',
                ...(it.dueDate ? { due: `${it.dueDate}T00:00:00.000Z` } : {}),
              },
            })
            .catch(() => {});
          existingProjTitles.add(it.title.trim().toLowerCase());
          syncedProjectTasks++;
        }
      }
    }

    await kv_setQuickTodos(todos);

    return NextResponse.json(
      {
        ok: true,
        pushedTodos,
        pulledTodos,
        updatedStatusCount,
        syncedProjectTasks,
        accountsSynced: clients.map((c) => c.key),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/google/tasks error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to sync Google Tasks' },
      { status: 500 }
    );
  }
}

