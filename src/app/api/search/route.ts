import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  kv_getAllProjects,
  kv_getCalendarEvents,
  kv_getCmsPosts,
  kv_getLeads,
  kv_getListings,
  kv_getQuickTodos,
  kv_getThreads,
} from '@/lib/kv';

export interface SearchHit {
  id: string;
  group:
    | 'Projects'
    | 'To-Dos & Milestones'
    | 'Calendar'
    | 'People (CRM)'
    | 'Listings'
    | 'Marketing'
    | 'Inbox';
  title: string;
  subtitle: string;
  badge?: string;
  href: string;
}

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();

    const [projects, leads, listings, threads, quickTodos, calEvents, cmsPosts] = await Promise.all([
      kv_getAllProjects(),
      kv_getLeads(),
      kv_getListings(),
      kv_getThreads(),
      kv_getQuickTodos(),
      kv_getCalendarEvents(),
      kv_getCmsPosts(),
    ]);

    const hits: SearchHit[] = [];

    for (const p of projects) {
      const projHay = `${p.title} ${p.clientName} ${p.propertyAddress || ''} ${p.clientPhone || ''} ${p.clientEmail || ''} ${p.stage}`.toLowerCase();
      if (!q || projHay.includes(q)) {
        hits.push({
          id: `proj-${p.id}`,
          group: 'Projects',
          title: p.title,
          subtitle: `${p.clientName}${p.propertyAddress ? ` · ${p.propertyAddress}` : ''}`,
          badge: p.stage,
          href: `/clickme/projects/${p.id}`,
        });
      }

      if (q) {
        for (const list of p.todoLists || []) {
          if (list.archived) continue;
          for (const it of list.items || []) {
            const todoHay = `${it.title} ${it.notes || ''} ${list.title}`.toLowerCase();
            if (todoHay.includes(q)) {
              hits.push({
                id: `todo-${it.id}`,
                group: 'To-Dos & Milestones',
                title: it.title,
                subtitle: `${p.title} · ${list.title}${it.dueDate ? ` · Due ${it.dueDate}` : ''}`,
                badge: it.completed ? 'Done' : 'Open',
                href: `/clickme/projects/${p.id}?tab=todos`,
              });
            }
          }
        }
        for (const ms of p.milestones || []) {
          const msHay = `${ms.title} ${ms.notes || ''}`.toLowerCase();
          if (msHay.includes(q)) {
            hits.push({
              id: `ms-${ms.id}`,
              group: 'To-Dos & Milestones',
              title: ms.title,
              subtitle: `${p.title} · Date: ${ms.date}`,
              badge: 'Key Date',
              href: `/clickme/projects/${p.id}?tab=dates`,
            });
          }
        }
      }
    }

    for (const l of leads) {
      const name = `${l.firstName || ''} ${l.lastName || ''}`.trim() || l.email || 'Lead';
      const leadHay = `${name} ${l.email || ''} ${l.phone || ''} ${l.notes || ''} ${(l.labels || []).join(' ')}`.toLowerCase();
      if (!q || leadHay.includes(q)) {
        hits.push({
          id: `lead-${l.id}`,
          group: 'People (CRM)',
          title: name,
          subtitle: `${l.phone || l.email || 'No contact info'}${l.status ? ` · ${l.status}` : ''}`,
          badge: Array.isArray(l.labels) && l.labels[0] ? String(l.labels[0]) : undefined,
          href: `/clickme/crm?view=team`,
        });
      }
    }

    for (const item of listings) {
      const listHay = `${item.title || ''} ${item.streetAddress || ''} ${item.city || ''} ${item.mlsId || ''} ${item.propertyType || ''}`.toLowerCase();
      if (!q || listHay.includes(q)) {
        hits.push({
          id: `listing-${item.id}`,
          group: 'Listings',
          title: item.title || item.streetAddress || 'Listing',
          subtitle: `${[item.city, item.state].filter(Boolean).join(', ')} · ${item.askingPrice || item.askingRent || ''}`,
          badge: item.status || 'Active',
          href: `/clickme/listings/edit/${item.id}`,
        });
      }
    }

    if (q) {
      for (const th of threads) {
        const thHay = `${th.subject || ''} ${th.from || ''} ${th.snippet || ''}`.toLowerCase();
        if (thHay.includes(q)) {
          hits.push({
            id: `thread-${th.id || Math.random()}`,
            group: 'Inbox',
            title: th.subject || 'Email Thread',
            subtitle: `${th.from || ''} · ${(th.snippet || '').slice(0, 70)}`,
            href: `/clickme/communications`,
          });
        }
      }
    }

    for (const qt of quickTodos) {
      const qtHay = `${qt.title} ${qt.assignee}`.toLowerCase();
      if (!q || qtHay.includes(q)) {
        hits.push({
          id: `qtodo-${qt.id}`,
          group: 'To-Dos & Milestones',
          title: qt.title,
          subtitle: `Daily To-Do · ${qt.assignee}${qt.dueDate ? ` · Due ${qt.dueDate}` : ''}`,
          badge: qt.completed ? 'Done' : 'Today',
          href: '/clickme',
        });
      }
    }

    for (const ev of calEvents) {
      const evHay = `${ev.title} ${ev.category} ${ev.notes || ''}`.toLowerCase();
      if (!q || evHay.includes(q)) {
        hits.push({
          id: `cal-${ev.id}`,
          group: 'Calendar',
          title: ev.title,
          subtitle: `${ev.date}${ev.time ? ` · ${ev.time}` : ''} · ${ev.category}`,
          badge: ev.category,
          href: '/clickme/schedule',
        });
      }
    }

    for (const post of cmsPosts) {
      const postHay = `${post.title} ${post.excerpt} ${post.contentType}`.toLowerCase();
      if (!q || postHay.includes(q)) {
        hits.push({
          id: `cms-${post.id}`,
          group: 'Marketing',
          title: post.title,
          subtitle: `${post.contentType} · ${post.status}`,
          badge: post.status,
          href: '/clickme/marketing?tab=library',
        });
      }
    }

    // Cap per group cleanly so Ctrl+K is fast & scannable
    const groupedCaps: Record<string, number> = {};
    const limited = hits.filter((h) => {
      groupedCaps[h.group] = (groupedCaps[h.group] || 0) + 1;
      return groupedCaps[h.group] <= 6;
    });

    return NextResponse.json({ results: limited }, { status: 200 });
  } catch (error) {
    console.error('GET /api/search error:', error);
    return NextResponse.json({ results: [] }, { status: 500 });
  }
}

