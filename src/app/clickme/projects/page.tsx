"use client";

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Plus,
  FolderKanban,
  Search,
  CheckCircle2,
  Eye,
  Lock,
  PauseCircle,
  Ban,
  Send,
  Calendar,
  ArrowRight,
  X,
  Circle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  PROJECT_STAGES,
  PROJECT_TYPE_LABELS,
  type AgentOwner,
  type ProjectDocument,
  type ProjectSummary,
  type ProjectType,
} from '@/types/projects';
import type { QuickTodoItem } from '@/types/cms';

function ProjectsHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [viewTab, setViewTab] = useState<'grid' | 'todos' | 'rollcall'>('grid');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'mark' | 'rachael' | 'both' | 'portal' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [fullProjects, setFullProjects] = useState<ProjectDocument[]>([]);
  const [quickTodos, setQuickTodos] = useState<QuickTodoItem[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [inlineInputs, setInlineInputs] = useState<Record<string, string>>({});
  const [newGeneralTodo, setNewGeneralTodo] = useState('');
  const [syncingGoogleTasks, setSyncingGoogleTasks] = useState(false);
  const [googleTasksMsg, setGoogleTasksMsg] = useState('');
  const [googleTasksNeedsReconnect, setGoogleTasksNeedsReconnect] = useState(false);

  // Create Modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ProjectType>('residential_buyer');
  const [ownerAgent, setOwnerAgent] = useState<AgentOwner>('both');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [contractSignedDate, setContractSignedDate] = useState('');
  const [linkedLeadId, setLinkedLeadId] = useState<string>('');
  const [linkedListingId, setLinkedListingId] = useState<string>('');
  const [creating, setCreating] = useState(false);

  // Friday Roll Call quick update inputs per projectId
  const [rollCallDrafts, setRollCallDrafts] = useState<Record<string, string>>({});
  const [sendingRollCall, setSendingRollCall] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [projRes, qtRes, leadsRes, listRes] = await Promise.all([
        fetch('/api/projects?full=1').then((r) => r.json()),
        fetch('/api/quick-todos').then((r) => r.json()).catch(() => ({})),
        fetch('/api/leads').then((r) => r.json()).catch(() => ({})),
        fetch('/api/listings').then((r) => r.json()).catch(() => []),
      ]);
      setProjects(projRes.projects || []);
      setFullProjects(projRes.fullProjects || []);
      setQuickTodos(Array.isArray(qtRes.todos) ? qtRes.todos : []);
      setLeads(leadsRes.leads || []);
      setListings(Array.isArray(listRes) ? listRes : listRes.listings || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const onRefresh = () => loadAll();
    window.addEventListener('clickme:data-updated', onRefresh);
    return () => window.removeEventListener('clickme:data-updated', onRefresh);
  }, []);

  useEffect(() => {
    const viewParam = searchParams.get('view');
    if (viewParam === 'todos') setViewTab('todos');
    else if (viewParam === 'rollcall') setViewTab('rollcall');
    else setViewTab('grid');
  }, [searchParams]);

  const closeNewModal = () => {
    setShowNewModal(false);
    if (searchParams.get('new') || searchParams.get('newFromLead') || searchParams.get('newFromListing')) {
      router.replace('/clickme/projects');
    }
  };

  // Auto-open modal when arriving from ?new=1, ?newFromLead=, or ?newFromListing=
  useEffect(() => {
    const newParam = searchParams.get('new');
    const leadId = searchParams.get('newFromLead');
    const listingId = searchParams.get('newFromListing');

    if (newParam === '1') {
      setShowNewModal(true);
    }
    if (leadId && leads.length > 0) {
      const found = leads.find((l) => String(l.id) === String(leadId));
      if (found) {
        const fullName = `${found.firstName || ''} ${found.lastName || ''}`.trim() || found.email || 'Client';
        setLinkedLeadId(String(found.id));
        setClientName(fullName);
        setClientEmail(found.email || '');
        setClientPhone(found.phone || '');
        setTitle(`${fullName} — Client Workspace`);
        setShowNewModal(true);
      }
    }
    if (listingId && listings.length > 0) {
      const found = listings.find((l) => String(l.id) === String(listingId));
      if (found) {
        setLinkedListingId(String(found.id));
        setPropertyAddress(
          [found.streetAddress || found.title, found.city, found.state].filter(Boolean).join(', ')
        );
        setType(found.category === 'Commercial' ? 'commercial' : 'residential_seller');
        setTitle(`${found.title || found.streetAddress} — Seller Project`);
        setShowNewModal(true);
      }
    }
  }, [searchParams, leads, listings]);

  const handleSelectLead = (id: string) => {
    setLinkedLeadId(id);
    const found = leads.find((l) => String(l.id) === id);
    if (found) {
      const fullName = `${found.firstName || ''} ${found.lastName || ''}`.trim() || found.email || '';
      setClientName(fullName);
      setClientEmail(found.email || '');
      setClientPhone(found.phone || '');
      if (!title.trim() && fullName) setTitle(`${fullName} — Real Estate Project`);
    }
  };

  const handleSelectListing = (id: string) => {
    setLinkedListingId(id);
    const found = listings.find((l) => String(l.id) === id);
    if (found) {
      setPropertyAddress(
        [found.streetAddress || found.title, found.city, found.state].filter(Boolean).join(', ')
      );
      if (!title.trim()) setTitle(`${found.title} — Deal Workspace`);
    }
  };

  const [createError, setCreateError] = useState('');
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !clientName.trim()) {
      setCreateError('Please enter a project title and client name.');
      return;
    }
    setCreating(true);
    setCreateError('');
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          type,
          ownerAgent,
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim() || undefined,
          clientPhone: clientPhone.trim() || undefined,
          propertyAddress: propertyAddress.trim() || undefined,
          contractSignedDate: contractSignedDate || undefined,
          linkedLeadId: linkedLeadId || undefined,
          linkedListingId: linkedListingId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.project?.id) {
        router.push(`/clickme/projects/${data.project.id}`);
      } else {
        setCreateError(data.error || 'Could not create project. Please try again.');
      }
    } catch {
      setCreateError('Network error creating project.');
    } finally {
      setCreating(false);
    }
  };

  const postQuickRollCallUpdate = async (proj: ProjectDocument) => {
    const body = (rollCallDrafts[proj.id] || '').trim();
    if (!body) return;
    setSendingRollCall(proj.id);
    try {
      await fetch(`/api/projects/${proj.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_message',
          title: `Weekly Update — ${new Date().toLocaleDateString()}`,
          category: 'Update',
          body,
          visibleToClient: true,
        }),
      });
      setRollCallDrafts((prev) => ({ ...prev, [proj.id]: '' }));
      await loadAll();
    } finally {
      setSendingRollCall(null);
    }
  };

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (ownerFilter === 'archived') {
        if (p.status !== 'archived') return false;
      } else {
        if (p.status === 'archived') return false;
        if (ownerFilter === 'mark' && p.ownerAgent !== 'mark' && p.ownerAgent !== 'both') return false;
        if (ownerFilter === 'rachael' && p.ownerAgent !== 'rachael' && p.ownerAgent !== 'both') return false;
        if (ownerFilter === 'both' && p.ownerAgent !== 'both') return false;
        if (ownerFilter === 'portal' && p.clientAccessStatus !== 'active') return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.title} ${p.clientName} ${p.propertyAddress || ''} ${p.stage}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, ownerFilter, searchQuery]);

  const activeFullProjects = useMemo(
    () => fullProjects.filter((p) => p.status === 'active'),
    [fullProjects]
  );

  const portalBadge = (status: ProjectSummary['clientAccessStatus']) => {
    if (status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
          <Eye className="w-3 h-3" /> Portal Active
        </span>
      );
    }
    if (status === 'paused') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
          <PauseCircle className="w-3 h-3" /> Paused
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold">
        <Ban className="w-3 h-3" /> Cut Off
      </span>
    );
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

  const toggleProjectTodo = async (projectId: string, listId: string, itemId: string, completed: boolean) => {
    await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_todo', listId, itemId, completed }),
    });
    loadAll();
  };

  const addInlineProjectTodo = async (projectId: string, listId: string) => {
    const titleText = (inlineInputs[listId] || '').trim();
    if (!titleText) return;
    await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add_todo', listId, title: titleText }),
    });
    setInlineInputs((prev) => ({ ...prev, [listId]: '' }));
    loadAll();
  };

  const addGeneralTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGeneralTodo.trim()) return;
    await fetch('/api/quick-todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newGeneralTodo.trim(), assignee: 'both' }),
    });
    setNewGeneralTodo('');
    loadAll();
  };

  const toggleGeneralTodo = async (id: string, completed: boolean) => {
    await fetch('/api/quick-todos', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, completed }),
    });
    loadAll();
  };

  const deleteGeneralTodo = async (id: string) => {
    await fetch(`/api/quick-todos?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    loadAll();
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
            Davis &amp; Garnett Client Workspaces
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Projects &amp; To-Do Lists
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Every client project, master to-do list, and client portal in one simple place. Amber = Team Only, Green = Client Can See.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Project
          </button>
        </div>
      </div>

      {viewTab === 'grid' ? (
        <>
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All Active' },
                { id: 'mark', label: 'Mark' },
                { id: 'rachael', label: 'Rachael' },
                { id: 'both', label: 'Shared' },
                { id: 'portal', label: 'Portal Active' },
                { id: 'archived', label: 'Archived' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOwnerFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    ownerFilter === f.id
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by client, address, stage..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 bg-white text-sm"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-gray-500">Loading projects...</div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border-2 border-dashed border-gray-200 p-12 text-center">
              <FolderKanban className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-gray-900 mb-1">No matching projects yet</h3>
              <p className="text-sm text-gray-500 max-w-md mx-auto mb-5">
                Start a living Basecamp-style workspace for a buyer, seller, or commercial client — everything stays Team Only until you flip it visible.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-[#D4AF37] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create Client Project
                </button>
                <button
                  type="button"
                  onClick={createDemoProject}
                  disabled={creatingDemo}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#fdf8eb] border border-[#D4AF37] text-[#9A7D3A] text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" /> {creatingDemo ? 'Creating Sample...' : 'Load Sample Client Project'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filtered.map((p) => {
                const pct = p.todoTotal > 0 ? Math.round((p.todoDone / p.todoTotal) * 100) : 0;
                return (
                  <Link
                    key={p.id}
                    href={`/clickme/projects/${p.id}`}
                    className="group bg-[#fbfaf7] hover:bg-white rounded-2xl border border-gray-200 hover:border-[#D4AF37] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="px-2.5 py-0.5 rounded-md bg-gray-900 text-white text-[10px] font-bold uppercase tracking-wider">
                          {PROJECT_TYPE_LABELS[p.type]}
                        </span>
                        {portalBadge(p.clientAccessStatus)}
                      </div>

                      <h3 className="text-lg font-bold text-gray-900 group-hover:text-[#9A7D3A] transition-colors leading-snug mb-1">
                        {p.title}
                      </h3>
                      <p className="text-xs font-semibold text-gray-700">{p.clientName}</p>
                      {p.propertyAddress && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{p.propertyAddress}</p>
                      )}

                      {/* Stage Progress */}
                      <div className="mt-4 pt-3 border-t border-gray-200/70">
                        <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                          <span className="text-[#9A7D3A]">{p.stage}</span>
                          <span className="text-gray-400">
                            Stage {p.stageIndex + 1}/{p.stageCount}
                          </span>
                        </div>
                        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${p.stageCount}, minmax(0, 1fr))` }}>
                          {Array.from({ length: p.stageCount }).map((_, idx) => (
                            <div
                              key={idx}
                              className={`h-1.5 rounded-full ${
                                idx <= p.stageIndex ? 'bg-[#D4AF37]' : 'bg-gray-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-gray-200/70 flex items-center justify-between text-xs text-gray-600">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        {p.todoDone}/{p.todoTotal} tasks ({pct}%)
                      </span>
                      <span className="text-[11px] font-bold text-gray-500">
                        {p.nextDueDate ? `Next: ${p.nextDueDate}` : p.ownerAgent.toUpperCase()}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      ) : viewTab === 'todos' ? (
        /* Basecamp Master All To-Do Lists View */
        <div className="space-y-6">
          {/* General Team To-Do List */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-[#111111] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">General Team &amp; Daily To-Do List</h2>
                <p className="text-xs text-white/70">Quick team tasks synced 2-way with Google Tasks.</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={syncingGoogleTasks}
                  onClick={async () => {
                    setSyncingGoogleTasks(true);
                    setGoogleTasksMsg('');
                    setGoogleTasksNeedsReconnect(false);
                    try {
                      const res = await fetch('/api/google/tasks', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ account: 'both', action: 'sync_all' }),
                      });
                      const d = await res.json();
                      if (!res.ok) {
                        setGoogleTasksNeedsReconnect(Boolean(d.needsReconnect));
                        setGoogleTasksMsg(d.error || 'Could not sync Google Tasks.');
                      } else {
                        await loadAll();
                        setGoogleTasksMsg(
                          `Synced Google Tasks! Pushed ${d.pushedTodos || 0} & pulled ${d.pulledTodos || 0} daily tasks, synced ${d.syncedProjectTasks || 0} project tasks.`
                        );
                      }
                    } finally {
                      setSyncingGoogleTasks(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#111111] hover:bg-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {syncingGoogleTasks ? 'Syncing Google Tasks...' : 'Sync Google Tasks'}
                </button>
                <span className="text-xs font-bold text-[#D4AF37]">
                  {quickTodos.filter((q) => !q.completed).length} Open
                </span>
              </div>
            </div>
            <div className="p-5 space-y-3">
              {googleTasksMsg && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    googleTasksNeedsReconnect
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <span>{googleTasksMsg}</span>
                  {googleTasksNeedsReconnect && (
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
              <form onSubmit={addGeneralTodo} className="flex gap-2">
                <input
                  type="text"
                  value={newGeneralTodo}
                  onChange={(e) => setNewGeneralTodo(e.target.value)}
                  placeholder="Add a general team to-do and press Enter..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-gray-200 text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
                >
                  + Add
                </button>
              </form>
              <div className="space-y-2">
                {quickTodos.map((qt) => (
                  <div key={qt.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 bg-[#fbfaf7]">
                    <button
                      type="button"
                      onClick={() => toggleGeneralTodo(qt.id, !qt.completed)}
                      className="text-gray-400 hover:text-emerald-600 cursor-pointer shrink-0"
                    >
                      {qt.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>
                    <span className={`flex-1 text-sm font-medium ${qt.completed ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                      {qt.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold uppercase">
                      {qt.assignee}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteGeneralTodo(qt.id)}
                      title="Delete task"
                      aria-label={`Delete ${qt.title}`}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {quickTodos.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-3">No general tasks yet — add one above!</p>
                )}
              </div>
            </div>
          </div>

          {/* All Project To-Do Lists */}
          {activeFullProjects.map((proj) => (
            <div key={proj.id} className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
              <div className="px-6 py-4 bg-[#fbfaf7] border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link href={`/clickme/projects/${proj.id}`} className="text-base font-extrabold text-gray-900 hover:text-[#9A7D3A]">
                    {proj.title}
                  </Link>
                  <div className="text-xs text-gray-500">
                    {proj.clientName} · {proj.stage}
                  </div>
                </div>
                <Link
                  href={`/clickme/projects/${proj.id}?tab=todos`}
                  className="text-xs font-bold text-[#9A7D3A] hover:underline"
                >
                  Open Full Project →
                </Link>
              </div>
              <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {proj.todoLists.filter((l) => !l.archived).map((list) => (
                  <div key={list.id} className="rounded-xl border border-gray-200 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-gray-900">{list.title}</h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          list.visibleToClient
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {list.visibleToClient ? <Eye className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {list.visibleToClient ? 'Client Sees' : 'Team Only'}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {list.items.map((it) => (
                        <div key={it.id} className="flex items-center gap-2.5 text-xs">
                          <button
                            type="button"
                            onClick={() => toggleProjectTodo(proj.id, list.id, it.id, !it.completed)}
                            className="text-gray-400 hover:text-emerald-600 cursor-pointer shrink-0"
                          >
                            {it.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Circle className="w-4 h-4" />
                            )}
                          </button>
                          <span className={`flex-1 ${it.completed ? 'line-through text-gray-400' : 'text-gray-800 font-medium'}`}>
                            {it.title}
                          </span>
                          {it.dueDate && <span className="text-[10px] text-gray-400">{it.dueDate}</span>}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={inlineInputs[list.id] || ''}
                        onChange={(e) => setInlineInputs((prev) => ({ ...prev, [list.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addInlineProjectTodo(proj.id, list.id);
                          }
                        }}
                        placeholder="+ Add a to-do..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addInlineProjectTodo(proj.id, list.id)}
                        className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Friday 15-Minute VIP Roll Call */
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 bg-[#111111] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Weekly Client Check-In</h2>
              <p className="text-xs text-white/70">
                Post quick client-visible updates straight to active Client Portals in seconds.
              </p>
            </div>
            <span className="text-xs font-bold text-[#D4AF37]">
              {activeFullProjects.length} Active Clients
            </span>
          </div>

          <div className="divide-y divide-gray-100">
            {activeFullProjects.length === 0 ? (
              <div className="p-10 text-center text-sm text-gray-500">
                No active client projects yet.
              </div>
            ) : (
              activeFullProjects.map((proj) => {
                const completedWeek = proj.todoLists.reduce(
                  (acc, l) => acc + l.items.filter((it) => it.completed).length,
                  0
                );
                const nextMs = proj.milestones.find((m) => !m.completed);
                return (
                  <div key={proj.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 lg:w-[34%]">
                      <div className="flex items-center gap-2 mb-1">
                        <Link
                          href={`/clickme/projects/${proj.id}`}
                          className="font-bold text-gray-900 hover:text-[#9A7D3A] truncate"
                        >
                          {proj.clientName} — {proj.title}
                        </Link>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                        <span className="font-semibold text-[#9A7D3A]">{proj.stage}</span>
                        <span>&middot;</span>
                        <span>{completedWeek} tasks done</span>
                        {nextMs && (
                          <>
                            <span>&middot;</span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> {nextMs.title} ({nextMs.date})
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-400 mt-1">
                        Last shared update:{' '}
                        {proj.lastClientUpdateAt
                          ? new Date(proj.lastClientUpdateAt).toLocaleDateString()
                          : 'None posted yet'}
                      </div>
                    </div>

                    <div className="flex-1 flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <input
                        type="text"
                        value={rollCallDrafts[proj.id] || ''}
                        onChange={(e) =>
                          setRollCallDrafts((prev) => ({ ...prev, [proj.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && rollCallDrafts[proj.id]?.trim()) {
                            e.preventDefault();
                            postQuickRollCallUpdate(proj);
                          }
                        }}
                        placeholder="Quick update to share on their Client Portal..."
                        className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-gray-50 focus:bg-white"
                      />
                      <button
                        type="button"
                        disabled={!rollCallDrafts[proj.id]?.trim() || sendingRollCall === proj.id}
                        onClick={() => postQuickRollCallUpdate(proj)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingRollCall === proj.id ? 'Posting...' : 'Post Update'}
                      </button>
                      <Link
                        href={`/clickme/projects/${proj.id}`}
                        className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 shrink-0"
                        title="Open Project"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* + New Project Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-[110] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#111111] text-white flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-bold">Start a Client Project</h2>
                <p className="text-xs text-white/65">
                  All starter lists start <strong>Team Only</strong> until you choose what the client sees.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 overflow-y-auto">
              {/* Optional CRM Lead & Listing Connectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Pull From CRM (Optional)
                  </label>
                  <select
                    value={linkedLeadId}
                    onChange={(e) => handleSelectLead(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-gray-200 text-xs bg-white"
                  >
                    <option value="">-- Pick existing CRM contact --</option>
                    {leads.map((l) => {
                      const n = `${l.firstName || ''} ${l.lastName || ''}`.trim() || l.email;
                      return (
                        <option key={l.id} value={l.id}>
                          {n} {l.phone ? `(${l.phone})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Link Property Listing (Optional)
                  </label>
                  <select
                    value={linkedListingId}
                    onChange={(e) => handleSelectListing(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-gray-200 text-xs bg-white"
                  >
                    <option value="">-- Pick a listing --</option>
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title || l.streetAddress}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Deal / Project Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as ProjectType)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    {Object.entries(PROJECT_TYPE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Lead Advisor
                  </label>
                  <select
                    value={ownerAgent}
                    onChange={(e) => setOwnerAgent(e.target.value as AgentOwner)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    <option value="both">Mark &amp; Rachael (Both)</option>
                    <option value="mark">Mark Davis</option>
                    <option value="rachael">Rachael Garnett</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 6100 Bahama Shores — Waterfront Purchase"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Client Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="John & Jane Smith"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Client Email
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="client@email.com"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Client Phone
                  </label>
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="813-555-0199"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Property Address (Optional)
                  </label>
                  <input
                    type="text"
                    value={propertyAddress}
                    onChange={(e) => setPropertyAddress(e.target.value)}
                    placeholder="3903 Northdale Blvd, Tampa FL"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Contract Signed Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={contractSignedDate}
                    onChange={(e) => setContractSignedDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">
                    Auto-fills Florida Contract Deadlines (Deposit, Inspection, Loan, Closing).
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                  <Lock className="w-3.5 h-3.5" /> Starts Private (Team Only)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-5 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    {creating ? 'Creating...' : 'Create Project'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProjectsHubPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Loading Client Projects...</div>}>
      <ProjectsHubContent />
    </Suspense>
  );
}

