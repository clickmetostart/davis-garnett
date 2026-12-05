"use client";

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  FolderKanban,
  ArrowRight,
  Plus,
  PhoneCall,
  Image as ImageIcon,
  Users,
  Sparkles,
  PenSquare,
  CalendarDays,
  Trash2,
  Copy,
  Check,
  X,
} from 'lucide-react';
import type { ProjectDocument, ProjectSummary } from '@/types/projects';
import type { QuickTodoItem } from '@/types/cms';

export default function TodayCommandCenter() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [ownerFilter, setOwnerFilter] = useState<'both' | 'mark' | 'rachael'>('both');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [fullProjects, setFullProjects] = useState<ProjectDocument[]>([]);
  const [quickTodos, setQuickTodos] = useState<QuickTodoItem[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [pendingImages, setPendingImages] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const [newQuickTodo, setNewQuickTodo] = useState('');
  const [addingQuick, setAddingQuick] = useState(false);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [syncingTasks, setSyncingTasks] = useState(false);
  const [tasksSyncMsg, setTasksSyncMsg] = useState('');
  const [tasksNeedsReconnect, setTasksNeedsReconnect] = useState(false);

  const [followUpTarget, setFollowUpTarget] = useState<{
    name: string;
    sub: string;
    href: string;
  } | null>(null);
  const [copiedScriptIdx, setCopiedScriptIdx] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [meRes, projRes, qtRes, leadsRes, imgRes] = await Promise.all([
        fetch('/api/auth/me').then((r) => r.json()).catch(() => ({})),
        fetch('/api/projects?full=1').then((r) => r.json()).catch(() => ({})),
        fetch('/api/quick-todos').then((r) => r.json()).catch(() => ({})),
        fetch('/api/leads').then((r) => r.json()).catch(() => ({})),
        fetch('/api/image-reviews').then((r) => r.json()).catch(() => ({})),
      ]);

      if (meRes?.user) setUser(meRes.user);
      if (Array.isArray(projRes?.projects)) setProjects(projRes.projects);
      if (Array.isArray(projRes?.fullProjects)) setFullProjects(projRes.fullProjects);
      if (Array.isArray(qtRes?.todos)) setQuickTodos(qtRes.todos);
      if (Array.isArray(leadsRes?.leads)) setLeads(leadsRes.leads);

      if (imgRes && typeof imgRes === 'object') {
        const reviews = imgRes.reviews || imgRes;
        const flaggedOrUnreviewed = Object.values(reviews || {}).filter(
          (v: any) => v?.status === 'flagged' || v?.status === 'placeholder_queued'
        ).length;
        setPendingImages(flaggedOrUnreviewed);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const onRefresh = () => loadData();
    window.addEventListener('clickme:data-updated', onRefresh);
    return () => window.removeEventListener('clickme:data-updated', onRefresh);
  }, [loadData]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const sevenDaysIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  }, []);

  const visibleProjects = useMemo(() => {
    return fullProjects.filter((p) => {
      if (p.status !== 'active') return false;
      if (ownerFilter === 'both') return true;
      return p.ownerAgent === ownerFilter || p.ownerAgent === 'both';
    });
  }, [fullProjects, ownerFilter]);

  const visibleQuickTodos = useMemo(() => {
    return quickTodos.filter((qt) => {
      if (qt.completed) return false;
      if (ownerFilter === 'both') return true;
      return qt.assignee === ownerFilter || qt.assignee === 'both';
    });
  }, [quickTodos, ownerFilter]);

  const attentionTodos = useMemo(() => {
    const items: Array<{
      projectId: string;
      projectTitle: string;
      clientName: string;
      listId: string;
      itemId: string;
      title: string;
      dueDate?: string;
      assignee: string;
      isOverdue: boolean;
    }> = [];

    for (const p of visibleProjects) {
      for (const list of p.todoLists || []) {
        if (list.archived) continue;
        for (const it of list.items || []) {
          if (it.completed) continue;
          if (ownerFilter !== 'both' && it.assignee !== ownerFilter && it.assignee !== 'unassigned') {
            continue;
          }
          const isOverdue = Boolean(it.dueDate && it.dueDate < todayIso);
          const isDueSoon = Boolean(it.dueDate && it.dueDate <= sevenDaysIso);
          if (isOverdue || isDueSoon || !it.dueDate) {
            items.push({
              projectId: p.id,
              projectTitle: p.title,
              clientName: p.clientName,
              listId: list.id,
              itemId: it.id,
              title: it.title,
              dueDate: it.dueDate,
              assignee: it.assignee,
              isOverdue,
            });
          }
        }
      }
    }

    return items
      .sort((a, b) => {
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return 0;
      })
      .slice(0, 10);
  }, [visibleProjects, ownerFilter, todayIso, sevenDaysIso]);

  const upcomingDeadlines = useMemo(() => {
    const list: Array<{
      projectId: string;
      projectTitle: string;
      clientName: string;
      title: string;
      date: string;
      daysLeft: number;
    }> = [];

    const nowMs = new Date(`${todayIso}T00:00:00Z`).getTime();

    for (const p of visibleProjects) {
      for (const ms of p.milestones || []) {
        if (ms.completed || !ms.date) continue;
        const msMs = new Date(`${ms.date}T00:00:00Z`).getTime();
        const daysLeft = Math.round((msMs - nowMs) / (1000 * 60 * 60 * 24));
        if (daysLeft <= 14) {
          list.push({
            projectId: p.id,
            projectTitle: p.title,
            clientName: p.clientName,
            title: ms.title,
            date: ms.date,
            daysLeft,
          });
        }
      }
    }
    return list.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 10);
  }, [visibleProjects, todayIso]);

  const recentActivity = useMemo(() => {
    const acts: Array<{
      id: string;
      summary: string;
      createdAt: string;
      href: string;
      kind: 'portal' | 'lead';
    }> = [];

    for (const p of visibleProjects) {
      for (const a of p.recentClientActivity || []) {
        acts.push({
          id: a.id,
          summary: a.summary,
          createdAt: a.createdAt,
          href: a.targetUrl || `/clickme/projects/${p.id}`,
          kind: 'portal',
        });
      }
    }

    for (const l of leads.slice(0, 5)) {
      const name = `${l.firstName || ''} ${l.lastName || ''}`.trim() || l.email || 'New Lead';
      acts.push({
        id: `lead-${l.id}`,
        summary: `Lead: ${name} (${l.status || 'New'})`,
        createdAt: l.date || new Date().toISOString(),
        href: '/clickme/crm?view=team',
        kind: 'lead',
      });
    }

    return acts
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);
  }, [visibleProjects, leads]);

  const silenceAlerts = useMemo(() => {
    const now = Date.now();
    const alerts: Array<{
      id: string;
      name: string;
      sub: string;
      daysSilent: number;
      type: 'project' | 'lead';
      href: string;
      projectId?: string;
    }> = [];

    for (const p of visibleProjects) {
      const last = new Date(p.lastAgentTouchAt || p.updatedAt).getTime();
      const days = Math.floor((now - last) / (1000 * 60 * 60 * 24));
      if (days >= 5) {
        alerts.push({
          id: p.id,
          name: p.title,
          sub: `${p.clientName} · ${p.stage}`,
          daysSilent: days,
          type: 'project',
          href: `/clickme/projects/${p.id}`,
          projectId: p.id,
        });
      }
    }

    for (const l of leads) {
      if (l.status === 'Closed' || l.status === 'Archived') continue;
      const last = new Date(l.date || 0).getTime();
      if (!last) continue;
      const days = Math.floor((now - last) / (1000 * 60 * 60 * 24));
      if (days >= 14) {
        const name = `${l.firstName || ''} ${l.lastName || ''}`.trim() || l.email || 'Contact';
        alerts.push({
          id: `lead-${l.id}`,
          name,
          sub: l.phone || l.email || 'CRM Contact',
          daysSilent: days,
          type: 'lead',
          href: '/clickme/crm?view=team',
        });
      }
    }

    return alerts.sort((a, b) => b.daysSilent - a.daysSilent).slice(0, 8);
  }, [visibleProjects, leads]);

  const handleAddQuickTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuickTodo.trim()) return;
    setAddingQuick(true);
    try {
      await fetch('/api/quick-todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newQuickTodo.trim(),
          assignee: ownerFilter,
          dueDate: todayIso,
        }),
      });
      setNewQuickTodo('');
      loadData();
    } finally {
      setAddingQuick(false);
    }
  };

  const toggleQuickTodo = async (id: string, completed: boolean) => {
    await fetch('/api/quick-todos', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, completed }),
    });
    loadData();
  };

  const deleteQuickTodo = async (id: string) => {
    await fetch(`/api/quick-todos?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadData();
  };

  const toggleTodoInline = async (projectId: string, listId: string, itemId: string) => {
    await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_todo', listId, itemId, completed: true }),
    });
    loadData();
  };

  const createDemoProject = async () => {
    setCreatingDemo(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demo: true }),
      });
      const data = await res.json();
      if (res.ok && data.project?.id) {
        router.push(`/clickme/projects/${data.project.id}`);
      }
    } finally {
      setCreatingDemo(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[70vh] text-gray-500 text-sm font-semibold">
        Loading Today&apos;s Workspace...
      </div>
    );
  }

  const followUpScripts = followUpTarget
    ? [
        `Hi ${followUpTarget.name.split(' ')[0]}, just checking in to see how everything is going! Did you have any questions about next steps or any homes we can pull up for you this week?`,
        `Hey ${followUpTarget.name.split(' ')[0]} — quick note from Davis & Garnett! Wanted to send over a fresh update on your timeline. What day works best for a 5-minute catch-up call?`,
        `Hi ${followUpTarget.name.split(' ')[0]}, I updated your notes on our side so we don't miss anything. Let me know whenever you're ready to tour or review numbers!`,
      ]
    : [];

  return (
    <div className="p-5 sm:p-8 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
            Davis &amp; Garnett Daily Workspace
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'},{' '}
            {user?.firstName || 'Team'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Your daily to-dos, upcoming key dates, client updates, and follow-ups in one simple place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1 shadow-xs">
            {[
              { id: 'both', label: 'All D&G' },
              { id: 'mark', label: 'Mark' },
              { id: 'rachael', label: 'Rachael' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOwnerFilter(opt.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  ownerFilter === opt.id
                    ? 'bg-[#111111] text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Link
            href="/clickme/projects?new=1"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-bold transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            New Client Project
          </Link>
        </div>
      </div>

      {/* Quick Action Strip (5th-grader clear) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Link
          href="/clickme/projects?new=1"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-gray-200 hover:border-[#D4AF37] shadow-xs transition-colors"
        >
          <div className="w-9 h-9 rounded-xl bg-[#fdf8eb] text-[#9A7D3A] flex items-center justify-center shrink-0">
            <FolderKanban className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-gray-900">Start Client Project</div>
            <div className="text-[11px] text-gray-500 truncate">To-dos, dates &amp; portal</div>
          </div>
        </Link>

        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent('clickme:open-quick-add', { detail: { tab: 'todo' } }))
          }
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-gray-200 hover:border-[#D4AF37] shadow-xs transition-colors text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-gray-900">+ Add a To-Do</div>
            <div className="text-[11px] text-gray-500 truncate">Daily or project task</div>
          </div>
        </button>

        <Link
          href="/clickme/marketing?tab=writer"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-gray-200 hover:border-[#D4AF37] shadow-xs transition-colors"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <PenSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-gray-900">Write Post / Email</div>
            <div className="text-[11px] text-gray-500 truncate">AI Studio &amp; social</div>
          </div>
        </Link>

        <Link
          href="/clickme/schedule"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-gray-200 hover:border-[#D4AF37] shadow-xs transition-colors"
        >
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-gray-900">Open Calendar</div>
            <div className="text-[11px] text-gray-500 truncate">Month, week &amp; showings</div>
          </div>
        </Link>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link
          href="/clickme/projects"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 hover:border-[#D4AF37] transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
            <span>Active Projects</span>
            <FolderKanban className="w-4 h-4 text-[#9A7D3A]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            {projects.filter((p) => p.status === 'active').length}
          </div>
          <div className="text-xs text-gray-500 mt-1">Client workspaces</div>
        </Link>

        <Link
          href="/clickme/schedule"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 hover:border-[#D4AF37] transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
            <span>Upcoming Dates</span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            {upcomingDeadlines.length}
          </div>
          <div className="text-xs text-gray-500 mt-1">Deadlines in next 14 days</div>
        </Link>

        <Link
          href="/clickme/crm?view=team"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 hover:border-[#D4AF37] transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
            <span>People in CRM</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-gray-900">{leads.length}</div>
          <div className="text-xs text-gray-500 mt-1">Davis &amp; Garnett contacts</div>
        </Link>

        <Link
          href="/clickme/image-review"
          className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 hover:border-[#D4AF37] transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
            <span>Photo Queue</span>
            <ImageIcon className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-gray-900">{pendingImages}</div>
          <div className="text-xs text-gray-500 mt-1">Flagged / queued swaps</div>
        </Link>
      </div>

      {/* Main 4-Card Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Daily + Project To-Dos with Inline Quick Add */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#9A7D3A]" />
              <h2 className="font-bold text-gray-900">Needs Attention Today (To-Dos)</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={syncingTasks}
                onClick={async () => {
                  setSyncingTasks(true);
                  setTasksSyncMsg('');
                  setTasksNeedsReconnect(false);
                  try {
                    const res = await fetch('/api/google/tasks', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ account: 'both', action: 'sync_all' }),
                    });
                    const d = await res.json();
                    if (!res.ok) {
                      setTasksNeedsReconnect(Boolean(d.needsReconnect));
                      setTasksSyncMsg(d.error || 'Could not sync Google Tasks.');
                    } else {
                      await loadData();
                      setTasksSyncMsg(
                        `Synced! +${d.pushedTodos || 0} pushed, +${d.pulledTodos || 0} pulled, ${d.syncedProjectTasks || 0} project tasks.`
                      );
                    }
                  } finally {
                    setSyncingTasks(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-[#fdf8eb] border border-[#D4AF37]/60 text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                {syncingTasks ? 'Syncing...' : 'Sync Google Tasks'}
              </button>
              <Link
                href="/clickme/projects?view=todos"
                className="text-xs font-bold text-[#9A7D3A] hover:underline"
              >
                All To-Do Lists →
              </Link>
            </div>
          </div>

          {tasksSyncMsg && (
            <div
              className={`mx-4 mt-3 px-3 py-2 rounded-xl text-[11px] font-semibold border ${
                tasksNeedsReconnect
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span>{tasksSyncMsg}</span>
              {tasksNeedsReconnect && (
                <a
                  href="/api/auth/google"
                  target="_blank"
                  rel="noreferrer"
                  className="ml-2 underline font-extrabold"
                >
                  Enable Google Tasks →
                </a>
              )}
            </div>
          )}

          <form onSubmit={handleAddQuickTodo} className="px-4 pt-4 flex gap-2">
            <input
              type="text"
              value={newQuickTodo}
              onChange={(e) => setNewQuickTodo(e.target.value)}
              placeholder="Type a quick to-do for today and press Enter..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-gray-200 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              disabled={addingQuick || !newQuickTodo.trim()}
              className="px-4 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
            >
              Add
            </button>
          </form>

          <div className="p-4 space-y-2 flex-1">
            {visibleQuickTodos.map((qt) => (
              <div
                key={qt.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#D4AF37]/30 bg-[#fdfbf5]"
              >
                <button
                  type="button"
                  onClick={() => toggleQuickTodo(qt.id, true)}
                  className="text-gray-400 hover:text-emerald-600 shrink-0 cursor-pointer"
                  title="Check off"
                >
                  <Circle className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-gray-900 truncate">{qt.title}</div>
                  <div className="text-[11px] text-[#9A7D3A] font-semibold">
                    Daily To-Do · {qt.assignee === 'both' ? 'All D&G' : qt.assignee}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteQuickTodo(qt.id)}
                  className="text-gray-300 hover:text-red-500 p-1 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {attentionTodos.map((t) => (
              <div
                key={t.itemId}
                className="flex items-start justify-between gap-3 p-3 rounded-xl border border-gray-100 hover:border-gray-200 bg-[#fbfaf7]"
              >
                <button
                  type="button"
                  onClick={() => toggleTodoInline(t.projectId, t.listId, t.itemId)}
                  className="mt-0.5 text-gray-400 hover:text-emerald-600 shrink-0 cursor-pointer"
                  title="Mark Complete"
                >
                  <Circle className="w-5 h-5" />
                </button>
                <Link href={`/clickme/projects/${t.projectId}`} className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-gray-900 truncate">{t.title}</div>
                  <div className="text-xs text-gray-500 truncate">
                    {t.projectTitle} · {t.clientName}
                  </div>
                </Link>
                {t.dueDate && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      t.isOverdue ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {t.isOverdue ? `Overdue ${t.dueDate}` : t.dueDate}
                  </span>
                )}
              </div>
            ))}

            {visibleQuickTodos.length === 0 && attentionTodos.length === 0 && (
              <div className="py-8 text-center text-sm text-gray-500">
                <p className="font-semibold text-gray-700 mb-1">You&apos;re all caught up!</p>
                <p className="text-xs mb-4">
                  Type a daily to-do above, start a real Client Project, or load a 1-click sample project to explore.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Link
                    href="/clickme/projects?new=1"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-bold"
                  >
                    Start First Project <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  {projects.length === 0 && (
                    <button
                      type="button"
                      onClick={createDemoProject}
                      disabled={creatingDemo}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#fdf8eb] border border-[#D4AF37] text-[#9A7D3A] text-xs font-bold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {creatingDemo ? 'Creating...' : 'Load Sample Project'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Card 2: Upcoming Key Dates */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              <h2 className="font-bold text-gray-900">Upcoming Key Dates &amp; Deadlines</h2>
            </div>
            <Link href="/clickme/schedule" className="text-xs font-bold text-[#9A7D3A] hover:underline">
              Full Calendar →
            </Link>
          </div>
          <div className="p-4 space-y-2 flex-1">
            {upcomingDeadlines.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-500">
                No deadlines in the next 14 days. Inside any project&apos;s <strong>Key Dates</strong> tab, you can auto-fill standard closing dates in one click.
              </div>
            ) : (
              upcomingDeadlines.map((d, i) => (
                <Link
                  key={`${d.projectId}-${i}`}
                  href={`/clickme/projects/${d.projectId}?tab=dates`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 hover:border-[#D4AF37] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 truncate">{d.title}</div>
                    <div className="text-xs text-gray-500 truncate">
                      {d.projectTitle} · {d.clientName}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      d.daysLeft <= 2
                        ? 'bg-red-100 text-red-700'
                        : d.daysLeft <= 7
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {d.daysLeft < 0
                      ? `${Math.abs(d.daysLeft)}d overdue`
                      : d.daysLeft === 0
                      ? 'Today'
                      : `In ${d.daysLeft}d (${d.date})`}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Card 3: Client Portal & Lead Activity */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <h2 className="font-bold text-gray-900">Client Portal &amp; Lead Pulse</h2>
            </div>
            <Link href="/clickme/crm?view=team" className="text-xs font-bold text-[#9A7D3A] hover:underline">
              Open CRM →
            </Link>
          </div>
          <div className="p-4 space-y-2 flex-1">
            {recentActivity.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-500">
                Client check-offs, home tour ratings, and new website inquiries appear here automatically.
              </div>
            ) : (
              recentActivity.map((act) => (
                <Link
                  key={act.id}
                  href={act.href}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">{act.summary}</div>
                    <div className="text-[11px] text-gray-400">
                      {new Date(act.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      act.kind === 'portal'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    {act.kind === 'portal' ? 'Client Portal' : 'CRM'}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Card 4: Follow-Up Radar with 1-Click Friendly Scripts */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-600" />
              <h2 className="font-bold text-gray-900">Silence Radar — Follow-Up Needed</h2>
            </div>
            <span className="text-[11px] font-semibold text-gray-400">5d Projects · 14d Leads</span>
          </div>
          <div className="p-4 space-y-2 flex-1">
            {silenceAlerts.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-500">
                No quiet projects or neglected leads right now — great momentum!
              </div>
            ) : (
              silenceAlerts.map((al) => (
                <div
                  key={al.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 bg-rose-50/30"
                >
                  <Link href={al.href} className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-gray-900 truncate">{al.name}</div>
                    <div className="text-xs text-gray-500 truncate">{al.sub}</div>
                  </Link>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                      {al.daysSilent}d quiet
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCopiedScriptIdx(null);
                        setFollowUpTarget({ name: al.name, sub: al.sub, href: al.href });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:border-[#D4AF37] text-[11px] font-bold text-gray-700 cursor-pointer"
                    >
                      Quick Script
                    </button>
                    {al.projectId && (
                      <button
                        type="button"
                        onClick={() =>
                          window.dispatchEvent(
                            new CustomEvent('clickme:open-quick-add', {
                              detail: { tab: 'call', projectId: al.projectId },
                            })
                          )
                        }
                        className="p-1.5 rounded-lg bg-white border border-gray-200 hover:border-[#D4AF37] text-gray-700 cursor-pointer"
                        title="Log Call / Showing Note"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Quick Follow-Up Script Modal */}
      {followUpTarget && (
        <div
          className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFollowUpTarget(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">1-Tap Follow-Up Ideas</h3>
                <p className="text-xs text-white/65">{followUpTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setFollowUpTarget(null)}
                className="p-1 rounded-lg text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {followUpScripts.map((text, idx) => (
                <div key={idx} className="p-3.5 rounded-xl border border-gray-200 bg-gray-50 space-y-2">
                  <p className="text-sm text-gray-800 leading-relaxed">{text}</p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(text);
                      setCopiedScriptIdx(idx);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-bold cursor-pointer"
                  >
                    {copiedScriptIdx === idx ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Text Message
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
