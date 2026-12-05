"use client";

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Eye,
  ArrowRight,
  Plus,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  MapPin,
  Video,
  UserPlus,
  ExternalLink,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectDocument } from '@/types/projects';
import type { CalendarEventCategory, CalendarEventItem, CmsPost } from '@/types/cms';
import { formatFriendlyDate, getLocalIsoDate } from '@/lib/dateLocal';

interface UnifiedCalItem {
  id: string;
  date: string;
  time?: string;
  title: string;
  category: string;
  kind: 'milestone' | 'todo' | 'event' | 'marketing' | 'google';
  projectId?: string;
  projectTitle?: string;
  clientName?: string;
  listId?: string;
  assignee: string;
  completed: boolean;
  visibleToClient: boolean;
  href: string;
  location?: string;
  googleEventId?: string;
  googleCalendarAccount?: 'mark' | 'rachael';
  googleHtmlLink?: string;
  meetLink?: string;
  attendees?: string[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function MasterSchedulePage() {
  const [projects, setProjects] = useState<ProjectDocument[]>([]);
  const [calEvents, setCalEvents] = useState<CalendarEventItem[]>([]);
  const [googleEvents, setGoogleEvents] = useState<any[]>([]);
  const [cmsPosts, setCmsPosts] = useState<CmsPost[]>([]);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');
  const [filter, setFilter] = useState<'all' | 'mark' | 'rachael' | 'google' | 'client' | 'portal' | 'milestones'>('all');
  const [loading, setLoading] = useState(true);
  const [activeAccount, setActiveAccount] = useState<'mark' | 'rachael'>('mark');
  const [gcalStatus, setGcalStatus] = useState<{
    mark: { connected: boolean; calendar: boolean; email: string };
    rachael: { connected: boolean; calendar: boolean; email: string };
  }>({
    mark: { connected: false, calendar: false, email: 'mark@davisgarnettsells.com' },
    rachael: { connected: false, calendar: false, email: 'rachael@davisgarnettsells.com' },
  });
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const [invitingEventId, setInvitingEventId] = useState<string | null>(null);

  const todayIso = getLocalIsoDate();
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string>(todayIso);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setViewMode('agenda');
    }
  }, []);

  // Add Event modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayIso);
  const [evTime, setEvTime] = useState('10:00');
  const [evCat, setEvCat] = useState<CalendarEventCategory>('Showing');
  const [evAssignee, setEvAssignee] = useState<'both' | 'mark' | 'rachael'>('both');
  const [evLocation, setEvLocation] = useState('');
  const [evGuestEmails, setEvGuestEmails] = useState('');
  const [evInviteCoAdvisor, setEvInviteCoAdvisor] = useState(true);
  const [evIncludeMeet, setEvIncludeMeet] = useState(false);
  const [evSyncToGoogle, setEvSyncToGoogle] = useState(true);
  const [evNotes, setEvNotes] = useState('');
  const [savingEv, setSavingEv] = useState(false);

  const loadSchedule = useCallback(async () => {
    setSyncingGoogle(true);
    try {
      const minDate = new Date(cursorDate);
      minDate.setDate(minDate.getDate() - 45);
      const maxDate = new Date(cursorDate);
      maxDate.setDate(maxDate.getDate() + 60);

      const [projRes, calRes, cmsRes, gStatusRes, gCalRes] = await Promise.all([
        fetch('/api/projects?full=1').then((r) => r.json()).catch(() => ({})),
        fetch('/api/calendar').then((r) => r.json()).catch(() => ({})),
        fetch('/api/marketing/content').then((r) => r.json()).catch(() => ({})),
        fetch('/api/auth/google/status').then((r) => r.json()).catch(() => ({})),
        fetch(
          `/api/google/calendar?timeMin=${encodeURIComponent(minDate.toISOString())}&timeMax=${encodeURIComponent(maxDate.toISOString())}`
        )
          .then((r) => r.json())
          .catch(() => ({})),
      ]);
      setProjects((projRes.fullProjects || []).filter((p: ProjectDocument) => p.status === 'active'));
      setCalEvents(Array.isArray(calRes.events) ? calRes.events : []);
      setCmsPosts(Array.isArray(cmsRes.posts) ? cmsRes.posts : []);
      setGoogleEvents(Array.isArray(gCalRes.events) ? gCalRes.events : []);
      if (gStatusRes.activeAdvisorKey) setActiveAccount(gStatusRes.activeAdvisorKey);
      if (gStatusRes.connections) {
        setGcalStatus({
          mark: {
            connected: Boolean(gStatusRes.connections.mark?.connected),
            calendar: Boolean(gStatusRes.connections.mark?.capabilities?.calendar),
            email: gStatusRes.connections.mark?.email || 'mark@davisgarnettsells.com',
          },
          rachael: {
            connected: Boolean(gStatusRes.connections.rachael?.connected),
            calendar: Boolean(gStatusRes.connections.rachael?.capabilities?.calendar),
            email: gStatusRes.connections.rachael?.email || 'rachael@davisgarnettsells.com',
          },
        });
      }
    } finally {
      setLoading(false);
      setSyncingGoogle(false);
    }
  }, [cursorDate]);

  useEffect(() => {
    loadSchedule();
    const onRefresh = () => loadSchedule();
    window.addEventListener('clickme:data-updated', onRefresh);
    return () => window.removeEventListener('clickme:data-updated', onRefresh);
  }, [loadSchedule]);

  const events = useMemo(() => {
    const out: UnifiedCalItem[] = [];

    for (const p of projects) {
      for (const ms of p.milestones || []) {
        if (!ms.date) continue;
        out.push({
          id: ms.id,
          date: ms.date,
          title: ms.title,
          category: 'Key Date',
          kind: 'milestone',
          projectId: p.id,
          projectTitle: p.title,
          clientName: p.clientName,
          assignee: p.ownerAgent,
          completed: ms.completed,
          visibleToClient: ms.visibleToClient,
          href: `/clickme/projects/${p.id}?tab=dates`,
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
            category: 'To-Do',
            kind: 'todo',
            projectId: p.id,
            projectTitle: p.title,
            clientName: p.clientName,
            listId: list.id,
            assignee: it.assignee,
            completed: it.completed,
            visibleToClient: list.visibleToClient && it.visibleToClient,
            href: `/clickme/projects/${p.id}?tab=todos`,
          });
        }
      }
    }

    const syncedGoogleIds = new Set<string>();
    for (const ev of calEvents) {
      if (ev.googleEventId) syncedGoogleIds.add(ev.googleEventId);
      out.push({
        id: ev.id,
        date: ev.date,
        time: ev.time,
        title: ev.title,
        category: ev.category,
        kind: 'event',
        assignee: ev.assignee,
        completed: ev.completed,
        visibleToClient: false,
        href: '/clickme/schedule',
        location: ev.location,
        googleEventId: ev.googleEventId,
        googleCalendarAccount: ev.googleCalendarAccount,
        googleHtmlLink: ev.googleHtmlLink,
        meetLink: ev.meetLink,
        attendees: ev.attendees,
      });
    }

    for (const gev of googleEvents) {
      if (gev.googleEventId && syncedGoogleIds.has(gev.googleEventId)) continue;
      out.push({
        id: gev.id,
        date: gev.date,
        time: gev.time,
        title: gev.title,
        category: gev.account === 'rachael' ? 'Rachael Google Cal' : 'Mark Google Cal',
        kind: 'google',
        assignee: gev.assignee || gev.account || 'both',
        completed: false,
        visibleToClient: false,
        href: gev.htmlLink || '/clickme/schedule',
        location: gev.location,
        googleEventId: gev.googleEventId,
        googleCalendarAccount: gev.account,
        googleHtmlLink: gev.htmlLink,
        meetLink: gev.meetLink,
        attendees: Array.isArray(gev.attendees) ? gev.attendees.map((a: any) => a.email) : [],
      });
    }

    for (const post of cmsPosts) {
      if (post.status === 'scheduled' && post.scheduledFor) {
        out.push({
          id: `cms-${post.id}`,
          date: post.scheduledFor,
          title: `Post: ${post.title}`,
          category: 'Marketing',
          kind: 'marketing',
          assignee: 'both',
          completed: false,
          visibleToClient: false,
          href: '/clickme/marketing?tab=library',
        });
      }
    }

    return out
      .filter((ev) => {
        if (filter === 'mark') return ev.assignee === 'mark' || ev.assignee === 'both';
        if (filter === 'rachael') return ev.assignee === 'rachael' || ev.assignee === 'both';
        if (filter === 'google') return ev.kind === 'google' || Boolean(ev.googleEventId);
        if (filter === 'client') return ev.assignee === 'client';
        if (filter === 'portal') return ev.visibleToClient;
        if (filter === 'milestones') return ev.kind === 'milestone';
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [projects, calEvents, googleEvents, cmsPosts, filter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalItem[]>();
    for (const ev of events) {
      if (!map.has(ev.date)) map.set(ev.date, []);
      map.get(ev.date)!.push(ev);
    }
    return map;
  }, [events]);

  const toggleEvent = async (ev: UnifiedCalItem) => {
    if (ev.kind === 'todo' && ev.projectId && ev.listId) {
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
    } else if (ev.kind === 'milestone' && ev.projectId) {
      await fetch(`/api/projects/${ev.projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_milestone',
          milestoneId: ev.id,
          completed: !ev.completed,
        }),
      });
    } else if (ev.kind === 'event') {
      await fetch('/api/calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ev.id, completed: !ev.completed }),
      });
    }
    loadSchedule();
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evDate) return;
    setSavingEv(true);
    try {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: evTitle.trim(),
          date: evDate,
          time: evTime.trim() || undefined,
          category: evCat,
          assignee: evAssignee,
          location: evLocation.trim() || undefined,
          guestEmails: evGuestEmails.trim() || undefined,
          inviteCoAdvisor: evInviteCoAdvisor,
          includeMeetLink: evIncludeMeet,
          syncToGoogle: evSyncToGoogle,
          account: activeAccount,
          notes: evNotes.trim() || undefined,
        }),
      });
      if (res.ok) {
        setEvTitle('');
        setEvLocation('');
        setEvGuestEmails('');
        setEvNotes('');
        setShowAddModal(false);
        loadSchedule();
      }
    } finally {
      setSavingEv(false);
    }
  };

  const downloadIcs = () => {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Davis & Garnett//ClickMe Portal//EN',
    ];
    for (const ev of events) {
      const stamp = ev.date.replace(/-/g, '');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${ev.id}@davisgarnettsells.com`);
      lines.push(`DTSTART;VALUE=DATE:${stamp}`);
      lines.push(`SUMMARY:${ev.title.replace(/,/g, '\\,')}`);
      if (ev.projectTitle) lines.push(`DESCRIPTION:${ev.projectTitle.replace(/,/g, '\\,')}`);
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'davis-garnett-schedule.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Month grid cells (6 weeks = 42 cells)
  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const startDate = new Date(year, month, 1 - startOffset);
    const cells: Array<{ iso: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      cells.push({ iso, dayNum: d.getDate(), inMonth: d.getMonth() === month });
    }
    return cells;
  }, [cursorDate]);

  // 7-day Week view cells starting Sunday of cursorDate's week
  const weekCells = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      return { iso, dayNum: d.getDate(), dayName: WEEK_DAYS[i] };
    });
  }, [cursorDate]);

  const handleConnectCalendar = (accountKey: 'mark' | 'rachael') => {
    const w = 500;
    const h = 620;
    const left = window.innerWidth / 2 - w / 2;
    const top = window.innerHeight / 2 - h / 2;
    window.open(
      `/api/auth/google?account=${accountKey}`,
      'GoogleCalAuth',
      `width=${w},height=${h},top=${top},left=${left}`
    );
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data === 'AUTH_SUCCESS') {
        window.removeEventListener('message', onMsg);
        loadSchedule();
      }
    };
    window.addEventListener('message', onMsg);
  };

  const handleInvitePartnerToEvent = async (ev: UnifiedCalItem, partnerEmail: string) => {
    if (!ev.googleEventId || !ev.googleCalendarAccount) return;
    setInvitingEventId(ev.id);
    try {
      const res = await fetch('/api/google/calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: ev.googleCalendarAccount,
          googleEventId: ev.googleEventId,
          addAttendeeEmail: partnerEmail,
        }),
      });
      if (res.ok) {
        await loadSchedule();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || 'Could not send invite.');
      }
    } finally {
      setInvitingEventId(null);
    }
  };

  const pillColor = (ev: UnifiedCalItem) => {
    if (ev.completed) return 'bg-gray-100 text-gray-400 line-through';
    if (ev.kind === 'milestone') return 'bg-amber-100 text-amber-900 border border-amber-300';
    if (ev.kind === 'marketing') return 'bg-teal-100 text-teal-900 border border-teal-300';
    if (ev.kind === 'google') return 'bg-sky-100 text-sky-900 border border-sky-300';
    if (ev.kind === 'event') {
      if (ev.category === 'Showing') return 'bg-emerald-100 text-emerald-900 border border-emerald-300';
      if (ev.category === 'Open House') return 'bg-amber-100 text-amber-900 border border-amber-300';
      if (ev.category === 'Inspection') return 'bg-orange-100 text-orange-900 border border-orange-300';
      if (ev.category === 'Closing') return 'bg-blue-100 text-blue-900 border border-blue-300';
      if (ev.category === 'Meeting') return 'bg-violet-100 text-violet-900 border border-violet-300';
      if (ev.category === 'Marketing') return 'bg-teal-100 text-teal-900 border border-teal-300';
      return 'bg-indigo-100 text-indigo-900 border border-indigo-300';
    }
    return 'bg-emerald-50 text-emerald-900 border border-emerald-200';
  };

  const selectedDayEvents = eventsByDate.get(selectedDay) || [];

  return (
    <div className="p-5 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
            Team &amp; Client Calendar
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Calendar &amp; Master Schedule
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Showings, open houses, project key dates, to-do due dates, and scheduled posts all on one shared calendar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingGoogle}
            onClick={() => loadSchedule()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#D4AF37] text-xs font-bold text-gray-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingGoogle ? 'animate-spin' : ''}`} />
            Sync Google
          </button>
          <button
            type="button"
            onClick={downloadIcs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#D4AF37] text-xs font-bold text-gray-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export .ics
          </button>
          <button
            type="button"
            onClick={() => {
              setEvDate(selectedDay || todayIso);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Event
          </button>
        </div>
      </div>

      {/* Google Workspace Calendar Sync Bar & Color Legend */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500 mr-1">
            Google Calendars:
          </span>
          {(['mark', 'rachael'] as const).map((k) => {
            const st = gcalStatus[k];
            const label = k === 'mark' ? 'Mark' : 'Rachael';
            return st.calendar ? (
              <span
                key={k}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {label} Calendar Synced
              </span>
            ) : (
              <button
                key={k}
                type="button"
                onClick={() => handleConnectCalendar(k)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fdf8eb] border border-[#D4AF37]/60 text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold cursor-pointer"
              >
                {st.connected ? `Enable ${label} Calendar` : `Connect ${label} Google`}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">Showing</span>
          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">Open House / Key Date</span>
          <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-900">Inspection</span>
          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900">Closing</span>
          <span className="px-2 py-0.5 rounded bg-violet-100 text-violet-900">Meeting</span>
          <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900">Google Cal</span>
        </div>
      </div>

      {/* Controls Bar: View Mode + Navigation + Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-gray-100 rounded-xl p-1">
            {[
              { id: 'month', label: 'Month' },
              { id: 'week', label: 'Week' },
              { id: 'agenda', label: 'Agenda List' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${viewMode === m.id ? 'bg-[#111111] text-white' : 'text-gray-600 hover:text-gray-900'
                  }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {viewMode !== 'agenda' && (
            <div className="flex items-center gap-1.5 ml-1">
              <button
                type="button"
                onClick={() => {
                  const next = new Date(cursorDate);
                  if (viewMode === 'month') next.setMonth(next.getMonth() - 1);
                  else next.setDate(next.getDate() - 7);
                  setCursorDate(next);
                }}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-sm font-extrabold text-gray-900 min-w-[140px] text-center">
                {MONTH_NAMES[cursorDate.getMonth()]} {cursorDate.getFullYear()}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = new Date(cursorDate);
                  if (viewMode === 'month') next.setMonth(next.getMonth() + 1);
                  else next.setDate(next.getDate() + 7);
                  setCursorDate(next);
                }}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCursorDate(new Date());
                  setSelectedDay(todayIso);
                }}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold hover:bg-gray-50 cursor-pointer"
              >
                Today
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Items' },
            { id: 'mark', label: 'Mark' },
            { id: 'rachael', label: 'Rachael' },
            { id: 'google', label: 'Google Cal' },
            { id: 'client', label: 'Client Tasks' },
            { id: 'portal', label: 'Client Sees' },
            { id: 'milestones', label: 'Key Dates' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${filter === f.id
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-[#D4AF37]'
                }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-gray-500">Loading calendar...</div>
      ) : viewMode === 'month' ? (
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          <div className="xl:col-span-3 bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
            <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
              {WEEK_DAYS.map((d) => (
                <div key={d} className="py-2.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthCells.map((cell) => {
                const dayItems = eventsByDate.get(cell.iso) || [];
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDay;
                return (
                  <div
                    key={cell.iso}
                    onClick={() => setSelectedDay(cell.iso)}
                    className={`min-h-[96px] p-1.5 border-b border-r border-gray-100 cursor-pointer transition-colors ${!cell.inMonth ? 'bg-gray-50/70 text-gray-400' : 'bg-white'
                      } ${isSelected ? 'ring-2 ring-inset ring-[#D4AF37]' : 'hover:bg-[#fbfaf7]'}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${isToday ? 'bg-[#111111] text-[#D4AF37]' : ''
                          }`}
                      >
                        {cell.dayNum}
                      </span>
                      {dayItems.length > 0 && (
                        <span className="text-[10px] font-bold text-gray-400">{dayItems.length}</span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {dayItems.slice(0, 3).map((ev) => (
                        <div
                          key={ev.id}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold truncate ${pillColor(ev)}`}
                          title={ev.title}
                        >
                          {ev.time ? `${ev.time} ` : ''}
                          {ev.title}
                        </div>
                      ))}
                      {dayItems.length > 3 && (
                        <div className="text-[10px] font-bold text-[#9A7D3A] pl-1">
                          +{dayItems.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Day Panel */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7D3A]">
                  Selected Day
                </div>
                <h2 className="text-lg font-extrabold text-gray-900">
                  {formatFriendlyDate(selectedDay)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEvDate(selectedDay);
                  setShowAddModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-bold cursor-pointer"
              >
                + Add Here
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <p className="text-xs text-gray-500 py-6 text-center">
                Nothing scheduled on {selectedDay}. Click <strong>+ Add Here</strong> to add a showing, open house, or reminder.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayEvents.map((ev) => {
                  const partnerKey = ev.googleCalendarAccount === 'mark' ? 'rachael' : 'mark';
                  const partnerEmail = `${partnerKey}@davisgarnettsells.com`;
                  const partnerLabel = partnerKey === 'mark' ? 'Invite Mark' : 'Invite Rachael';
                  const partnerAlreadyInvited = Boolean(
                    ev.attendees?.some((a) => a.toLowerCase().includes(partnerKey))
                  );
                  return (
                    <div key={ev.id} className="p-3 rounded-xl border border-gray-100 bg-[#fbfaf7] space-y-2">
                      <div className="flex items-start gap-2">
                        {ev.kind !== 'marketing' && ev.kind !== 'google' && (
                          <button
                            type="button"
                            onClick={() => toggleEvent(ev)}
                            className="mt-0.5 text-gray-400 hover:text-emerald-600 cursor-pointer shrink-0"
                          >
                            {ev.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Circle className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className={`text-xs font-bold ${ev.completed ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                            {ev.title}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {ev.category}
                            {ev.time ? ` · ${ev.time}` : ''}
                            {ev.projectTitle ? ` · ${ev.projectTitle}` : ''}
                          </div>
                          {ev.location && (
                            <div className="text-[11px] text-gray-600 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#9A7D3A] shrink-0" />
                              <span className="truncate">{ev.location}</span>
                            </div>
                          )}
                          {ev.attendees && ev.attendees.length > 0 && (
                            <div className="text-[10px] text-gray-500 truncate">
                              Guests: {ev.attendees.join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {ev.projectId && (
                          <Link href={ev.href} className="text-[11px] font-bold text-[#9A7D3A] hover:underline">
                            Open Project →
                          </Link>
                        )}
                        {ev.meetLink && (
                          <a
                            href={ev.meetLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                          >
                            <Video className="w-3 h-3" /> Google Meet
                          </a>
                        )}
                        {ev.googleHtmlLink && (
                          <a
                            href={ev.googleHtmlLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline"
                          >
                            Open in Google <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {ev.googleEventId && ev.googleCalendarAccount && !partnerAlreadyInvited && (
                          <button
                            type="button"
                            disabled={invitingEventId === ev.id}
                            onClick={() => handleInvitePartnerToEvent(ev, partnerEmail)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#111111] text-[#D4AF37] text-[10px] font-bold cursor-pointer"
                          >
                            <UserPlus className="w-3 h-3" /> {partnerLabel}
                          </button>
                        )}
                        {ev.kind === 'event' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/calendar?id=${encodeURIComponent(ev.id)}`, {
                                method: 'DELETE',
                              });
                              loadSchedule();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-50 text-rose-600 text-[10px] font-bold hover:bg-rose-100 cursor-pointer"
                            title="Delete event"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : viewMode === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekCells.map((cell) => {
            const dayItems = eventsByDate.get(cell.iso) || [];
            const isToday = cell.iso === todayIso;
            return (
              <div
                key={cell.iso}
                className={`bg-white rounded-2xl border p-3 min-h-[260px] flex flex-col gap-2 ${isToday ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]' : 'border-gray-200'
                  }`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-gray-400">{cell.dayName}</div>
                    <div className="text-base font-extrabold text-gray-900">{cell.dayNum}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEvDate(cell.iso);
                      setShowAddModal(true);
                    }}
                    className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                    title="Add event on this day"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1.5 flex-1">
                  {dayItems.map((ev) => (
                    <div key={ev.id} className={`p-2 rounded-lg text-[11px] font-semibold ${pillColor(ev)}`}>
                      <div className="font-bold">{ev.title}</div>
                      {ev.time && <div className="text-[10px] opacity-80">{ev.time}</div>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center space-y-2">
          <CalendarDays className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="text-sm font-bold text-gray-800">No scheduled items match this filter</p>
          <p className="text-xs text-gray-500">
            Click <strong>+ Add Event</strong> above or add due dates inside any Client Project.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {Array.from(eventsByDate.entries()).map(([date, dayEvents]) => {
            const isPast = date < todayIso;
            const isToday = date === todayIso;
            return (
              <div key={date} className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                <div
                  className={`px-5 py-3 border-b border-gray-100 flex items-center justify-between ${isToday ? 'bg-[#fdf8eb]' : isPast ? 'bg-red-50/40' : 'bg-gray-50/60'
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-gray-900">
                      {formatFriendlyDate(date)}
                    </span>
                    {isToday && (
                      <span className="px-2 py-0.5 rounded-full bg-[#D4AF37] text-[#111111] text-[10px] font-extrabold uppercase">
                        Today
                      </span>
                    )}
                    {isPast && dayEvents.some((e) => !e.completed) && (
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-extrabold uppercase">
                        Past Due
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-gray-500">{dayEvents.length} item(s)</span>
                </div>

                <div className="divide-y divide-gray-100">
                  {dayEvents.map((ev) => (
                    <div key={`${ev.kind}-${ev.id}`} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {ev.kind !== 'marketing' && ev.kind !== 'google' && (
                          <button
                            type="button"
                            onClick={() => toggleEvent(ev)}
                            className="text-gray-400 hover:text-emerald-600 shrink-0 cursor-pointer"
                          >
                            {ev.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <Circle className="w-5 h-5" />
                            )}
                          </button>
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-semibold truncate ${ev.completed ? 'line-through text-gray-400' : 'text-gray-900'
                              }`}
                          >
                            {ev.title}
                          </div>
                          <div className="text-xs text-gray-500 truncate">
                            {ev.category}
                            {ev.time ? ` · ${ev.time}` : ''}
                            {ev.projectTitle ? ` · ${ev.projectTitle}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {ev.visibleToClient && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            <Eye className="w-3 h-3" /> Client Sees
                          </span>
                        )}
                        {ev.googleHtmlLink ? (
                          <a
                            href={ev.googleHtmlLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold text-blue-600 hover:underline whitespace-nowrap"
                          >
                            Google <ExternalLink className="w-3 h-3 inline" />
                          </a>
                        ) : ev.href && ev.href !== '/clickme/schedule' ? (
                          <Link
                            href={ev.href}
                            className="text-xs font-bold text-[#9A7D3A] hover:underline whitespace-nowrap"
                          >
                            Open <ArrowRight className="w-3 h-3 inline" />
                          </Link>
                        ) : null}
                        {ev.kind === 'event' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/calendar?id=${encodeURIComponent(ev.id)}`, {
                                method: 'DELETE',
                              });
                              loadSchedule();
                            }}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                            title="Delete event"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* Add Calendar Event Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between">
              <h2 className="text-base font-bold">Add Calendar Event</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-white/70 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddEvent} className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Event Title
                </label>
                <input
                  required
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="e.g., Open House at 2410 Bayshore Blvd"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Date
                  </label>
                  <input
                    required
                    type="date"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Time
                  </label>
                  <input
                    type="time"
                    value={evTime}
                    onChange={(e) => setEvTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Category
                  </label>
                  <select
                    value={evCat}
                    onChange={(e) => setEvCat(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    <option value="Showing">Showing</option>
                    <option value="Open House">Open House</option>
                    <option value="Inspection">Inspection</option>
                    <option value="Closing">Closing</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Reminder">Reminder</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Who
                  </label>
                  <select
                    value={evAssignee}
                    onChange={(e) => setEvAssignee(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    <option value="both">Mark &amp; Rachael</option>
                    <option value="mark">Mark Davis</option>
                    <option value="rachael">Rachael Garnett</option>
                  </select>
                </div>
              </div>
              <input
                type="text"
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Location / Property address (optional)"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <input
                type="text"
                value={evGuestEmails}
                onChange={(e) => setEvGuestEmails(e.target.value)}
                placeholder="Guest / Client emails to invite (comma-separated)"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <div className="space-y-2 bg-gray-50 p-3 rounded-xl border border-gray-200 text-xs">
                <label className="flex items-center gap-2 font-semibold text-gray-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={evInviteCoAdvisor}
                    onChange={(e) => setEvInviteCoAdvisor(e.target.checked)}
                  />
                  <span>
                    {activeAccount === 'rachael'
                      ? 'Invite Mark Davis (mark@davisgarnettsells.com)'
                      : 'Invite Rachael Garnett (rachael@davisgarnettsells.com)'}
                  </span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={evIncludeMeet}
                    onChange={(e) => setEvIncludeMeet(e.target.checked)}
                  />
                  <span>Attach Google Meet video link</span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={evSyncToGoogle}
                    onChange={(e) => setEvSyncToGoogle(e.target.checked)}
                  />
                  <span>Sync &amp; color-code on Google Calendar</span>
                </label>
              </div>
              <textarea
                rows={2}
                value={evNotes}
                onChange={(e) => setEvNotes(e.target.value)}
                placeholder="Optional notes or gate code..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEv}
                  className="px-5 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold cursor-pointer"
                >
                  {savingEv ? 'Saving...' : 'Save Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
