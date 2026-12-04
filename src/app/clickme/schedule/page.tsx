"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, CheckCircle2, Circle, Eye, ArrowRight } from 'lucide-react';
import type { ProjectDocument } from '@/types/projects';

interface ScheduleEvent {
  id: string;
  date: string;
  title: string;
  kind: 'milestone' | 'todo';
  projectId: string;
  projectTitle: string;
  clientName: string;
  listId?: string;
  assignee: string;
  completed: boolean;
  visibleToClient: boolean;
}

export default function MasterSchedulePage() {
  const [projects, setProjects] = useState<ProjectDocument[]>([]);
  const [filter, setFilter] = useState<'all' | 'mark' | 'rachael' | 'client' | 'portal' | 'milestones'>('all');
  const [loading, setLoading] = useState(true);

  const loadSchedule = async () => {
    try {
      const res = await fetch('/api/projects?full=1');
      const data = await res.json();
      setProjects((data.fullProjects || []).filter((p: ProjectDocument) => p.status === 'active'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, []);

  const events = useMemo(() => {
    const out: ScheduleEvent[] = [];

    for (const p of projects) {
      for (const ms of p.milestones || []) {
        if (!ms.date) continue;
        out.push({
          id: ms.id,
          date: ms.date,
          title: ms.title,
          kind: 'milestone',
          projectId: p.id,
          projectTitle: p.title,
          clientName: p.clientName,
          assignee: p.ownerAgent,
          completed: ms.completed,
          visibleToClient: ms.visibleToClient,
        });
      }

      for (const list of p.todoLists || []) {
        if (list.archived) continue;
        for (const it of list.items || []) {
          if (!it.dueDate) continue;
          out.push({
            id: it.id,
            date: it.dueDate,
            title: it.title,
            kind: 'todo',
            projectId: p.id,
            projectTitle: p.title,
            clientName: p.clientName,
            listId: list.id,
            assignee: it.assignee,
            completed: it.completed,
            visibleToClient: list.visibleToClient && it.visibleToClient,
          });
        }
      }
    }

    return out
      .filter((ev) => {
        if (filter === 'mark') return ev.assignee === 'mark' || ev.assignee === 'both';
        if (filter === 'rachael') return ev.assignee === 'rachael' || ev.assignee === 'both';
        if (filter === 'client') return ev.assignee === 'client';
        if (filter === 'portal') return ev.visibleToClient;
        if (filter === 'milestones') return ev.kind === 'milestone';
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [projects, filter]);

  const toggleEvent = async (ev: ScheduleEvent) => {
    if (ev.kind === 'todo' && ev.listId) {
      await fetch(`/api/projects/${ev.projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_todo',
          listId: ev.listId,
          itemId: ev.id,
          completed: !ev.completed,
        }),
      });
    } else if (ev.kind === 'milestone') {
      await fetch(`/api/projects/${ev.projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_milestone',
          milestoneId: ev.id,
          completed: !ev.completed,
        }),
      });
    }
    loadSchedule();
  };

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ScheduleEvent[]>();
    for (const ev of events) {
      if (!map.has(ev.date)) map.set(ev.date, []);
      map.get(ev.date)!.push(ev);
    }
    return Array.from(map.entries());
  }, [events]);

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="p-5 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
            One Unified Calendar
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Master Schedule
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Every contract deadline and to-do due date across all active projects in one place — zero double-entry.
          </p>
        </div>

        <Link
          href="/clickme/projects"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors"
        >
          Open Client Projects <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'all', label: 'All Items' },
          { id: 'mark', label: 'Mark' },
          { id: 'rachael', label: 'Rachael' },
          { id: 'client', label: 'Client Tasks' },
          { id: 'milestones', label: 'Contract Deadlines Only' },
          { id: 'portal', label: 'Shared in Client Portal' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id as any)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              filter === f.id
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-gray-500">Loading Master Schedule...</div>
      ) : groupedByDate.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-dashed border-gray-200 p-12 text-center">
          <CalendarDays className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-gray-900 mb-1">No dated milestones or to-dos yet</h3>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            Whenever you add a due date to a to-do or generate Florida Contract Deadlines inside a Client Project, it appears here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([dateStr, dayEvents]) => {
            const isPast = dateStr < todayIso;
            const isToday = dateStr === todayIso;
            return (
              <div
                key={dateStr}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs"
              >
                <div
                  className={`px-5 py-3 border-b border-gray-100 flex items-center justify-between ${
                    isToday ? 'bg-[#fdf8eb]' : isPast ? 'bg-rose-50/40' : 'bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-extrabold text-gray-900">{dateStr}</span>
                    {isToday && (
                      <span className="px-2 py-0.5 rounded-full bg-[#D4AF37] text-[#111111] text-[10px] font-bold uppercase">
                        Today
                      </span>
                    )}
                    {isPast && dayEvents.some((e) => !e.completed) && (
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold uppercase">
                        Past Due Items
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-gray-400">
                    {dayEvents.length} item{dayEvents.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="divide-y divide-gray-100">
                  {dayEvents.map((ev) => (
                    <div
                      key={`${ev.kind}-${ev.id}`}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-gray-50/70"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleEvent(ev)}
                          className="shrink-0 text-gray-400 hover:text-emerald-600 cursor-pointer"
                        >
                          {ev.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <Link
                          href={`/clickme/projects/${ev.projectId}?tab=${ev.kind === 'milestone' ? 'dates' : 'todos'}`}
                          className="min-w-0"
                        >
                          <div
                            className={`text-sm font-semibold truncate ${
                              ev.completed ? 'line-through text-gray-400' : 'text-gray-900'
                            }`}
                          >
                            {ev.title}
                          </div>
                          <div className="text-xs text-gray-500 truncate">
                            {ev.projectTitle} · {ev.clientName}
                          </div>
                        </Link>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            ev.kind === 'milestone'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {ev.kind === 'milestone' ? 'Key Date' : 'To-Do'}
                        </span>
                        {ev.visibleToClient && (
                          <span
                            className="p-1 rounded-md bg-emerald-50 text-emerald-700"
                            title="Visible in Client Portal"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

