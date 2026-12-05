'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useWalkthrough } from '@/components/clickme/WalkthroughProvider';
import {
  Plus,
  Search,
  Phone,
  MessageSquareText,
  MessageCircle,
  ExternalLink,
  LayoutGrid,
  List,
  Upload,
  Download,
  Tag,
  Trash2,
  SlidersHorizontal,
  RefreshCw,
  X,
  Check,
  Sparkles,
} from 'lucide-react';

const STATUS_OPTIONS = [
  'All',
  'New',
  'Contacted',
  'Showing',
  'Under Contract',
  'Closed',
  'Nurture',
  'Cold',
];

const STATUS_STYLE: Record<string, string> = {
  New: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Contacted: 'bg-sky-50 text-sky-700 border-sky-200',
  Showing: 'bg-amber-50 text-amber-800 border-amber-200',
  'Under Contract': 'bg-purple-50 text-purple-700 border-purple-200',
  Closed: 'bg-slate-900 text-white border-slate-900',
  Nurture: 'bg-teal-50 text-teal-700 border-teal-200',
  Cold: 'bg-slate-100 text-slate-600 border-slate-200',
};

function NetworkCRMContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { startWalkthrough } = useWalkthrough();

  const [leads, setLeads] = useState<any[]>([]);
  const [labelsData, setLabelsData] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'my_crm' | 'team_crm'>(
    searchParams.get('view') === 'my' ? 'my_crm' : 'team_crm'
  );
  const [layoutMode, setLayoutMode] = useState<'cards' | 'table'>('cards');
  const [activeLabel, setActiveLabel] = useState('All Contacts');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'unread'>('newest');
  const [searchQuery, setSearchQuery] = useState('');

  // Selection & Bulk Actions
  const [selectedLeadIds, setSelectedLeadIds] = useState<any[]>([]);
  const [showBulkLabelMenu, setShowBulkLabelMenu] = useState(false);
  const bulkMenuRef = useRef<HTMLDivElement>(null);

  // Modals
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [newLead, setNewLead] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    status: 'New',
    interest: '',
    assignedAdvisor: 'both',
    notes: '',
    labels: ['Contact Form: General'] as string[],
    isShared: true,
  });

  const [isCreatingLabel, setIsCreatingLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#319795');

  const [isRoutingMenuOpen, setIsRoutingMenuOpen] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [formRouting, setFormRouting] = useState<Record<string, string[]>>({
    'Commercial / Mixed-Use': [],
    'Showing Request': [],
    'Buying or Selling Consultation': [],
    'Developments Info': [],
    'Land & Acreage': [],
    'Strategic Partner': [],
    'General Question': [],
  });

  const [isGoogleSyncOpen, setIsGoogleSyncOpen] = useState(false);
  const [googleSyncBusy, setGoogleSyncBusy] = useState(false);
  const [googleSyncMsg, setGoogleSyncMsg] = useState('');
  const [googleSyncNeedsReconnect, setGoogleSyncNeedsReconnect] = useState(false);

  const [submitState, setSubmitState] = useState<
    'idle' | 'ready' | 'confirming' | 'submitting' | 'completed' | 'hidden'
  >('hidden');

  const csvInputRef = useRef<HTMLInputElement>(null);

  const fetchLeads = useCallback(async () => {
    try {
      const res = await fetch('/api/leads', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.leads)) setLeads(data.leads);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLabels = useCallback(async () => {
    try {
      const res = await fetch('/api/labels', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.labels)) setLabelsData(data.labels);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchLeads();
    fetchLabels();

    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) setUser(data.user);
      })
      .catch(() => {});

    fetch('/api/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data?.onboarding) {
          if (data.onboarding.crmImported === 'Submitted') {
            setSubmitState('completed');
          } else if (
            data.onboarding.crmImported === false ||
            data.onboarding.crmImported === undefined
          ) {
            setSubmitState('idle');
          } else {
            setSubmitState('hidden');
          }
        }
        if (data?.formRouting) setFormRouting(data.formRouting);
      })
      .catch(() => {});

    const handleClickOutside = (event: MouseEvent) => {
      if (bulkMenuRef.current && !bulkMenuRef.current.contains(event.target as Node)) {
        setShowBulkLabelMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [fetchLeads, fetchLabels]);

  useEffect(() => {
    if (
      submitState === 'completed' ||
      submitState === 'confirming' ||
      submitState === 'submitting' ||
      submitState === 'hidden'
    ) {
      return;
    }
    setSubmitState(leads.length > 0 ? 'ready' : 'idle');
  }, [leads, submitState]);

  useEffect(() => {
    setViewMode(searchParams.get('view') === 'my' ? 'my_crm' : 'team_crm');
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get('walkthrough') === 'true') {
      startWalkthrough(
        'dummyClientEntered',
        [
          {
            targetId: 'btn-add-lead',
            title: 'Add a CRM Contact',
            content: 'Click "+ Add Lead" to add a new client to your CRM card grid.',
            position: 'bottom',
            actionRequired: true,
          },
        ],
        () => router.push('/clickme')
      );
    }
  }, [searchParams, startWalkthrough, router]);

  const handleSubmitModule = async () => {
    setSubmitState('submitting');
    try {
      await fetch('/api/onboarding/submit-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleName: 'CRM Import',
          payload: { crmImported: 'Submitted', totalLeads: leads.length },
        }),
      });
      setSubmitState('completed');
      setTimeout(() => router.push('/clickme'), 1500);
    } catch {
      setSubmitState('ready');
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullName = `${newLead.firstName} ${newLead.lastName}`.trim();
    if (!fullName && !newLead.email && !newLead.phone) return;
    await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newLead,
        name: fullName || newLead.email || newLead.phone,
        ownerId: user?.id,
        isSpam: false,
        isTrashed: false,
      }),
    });
    setIsAddingLead(false);
    setNewLead({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      status: 'New',
      interest: '',
      assignedAdvisor: 'both',
      notes: '',
      labels: ['Contact Form: General'],
      isShared: true,
    });
    fetchLeads();
  };

  const createLabel = async () => {
    if (!newLabelName.trim()) return;
    await fetch('/api/labels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newLabelName.trim(), color: newLabelColor }),
    });
    fetchLabels();
    setIsCreatingLabel(false);
    setNewLabelName('');
  };

  const saveFormRouting = async () => {
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formRouting }),
    });
    setIsRoutingMenuOpen(false);
  };

  const handleBulkToggleLabel = async (labelName: string) => {
    if (selectedLeadIds.length === 0) return;
    const allHave = selectedLeadIds.every((id) => {
      const lead = leads.find((l) => l.id === id);
      return lead && (lead.labels || lead.lists || []).includes(labelName);
    });
    await Promise.all(
      selectedLeadIds.map((id) => {
        const lead = leads.find((l) => l.id === id);
        if (!lead) return Promise.resolve();
        const cur: string[] = [...(lead.labels || lead.lists || [])];
        const next = allHave
          ? cur.filter((l) => l !== labelName)
          : cur.includes(labelName)
          ? cur
          : [...cur, labelName];
        return fetch(`/api/leads/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ labels: next }),
        });
      })
    );
    fetchLeads();
  };

  const trashSelected = async () => {
    await Promise.all(
      selectedLeadIds.map((id) =>
        fetch(`/api/leads/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isTrashed: true }),
        })
      )
    );
    setSelectedLeadIds([]);
    fetchLeads();
  };

  const restoreSelected = async () => {
    await Promise.all(
      selectedLeadIds.map((id) =>
        fetch(`/api/leads/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isTrashed: false }),
        })
      )
    );
    setSelectedLeadIds([]);
    fetchLeads();
  };

  const deleteSelectedPermanently = async () => {
    if (!confirm(`Permanently delete ${selectedLeadIds.length} contact(s)?`)) return;
    await Promise.all(
      selectedLeadIds.map((id) => fetch(`/api/leads/${id}`, { method: 'DELETE' }))
    );
    setSelectedLeadIds([]);
    fetchLeads();
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (!text) return;
      const rows = text.split('\n');
      if (rows.length < 2) return alert('No data found in CSV');
      const headers = rows[0].split(',').map((h) => h.trim().toLowerCase());
      const nameIdx = headers.findIndex((h) => h.includes('name'));
      const emailIdx = headers.findIndex((h) => h.includes('email'));
      const phoneIdx = headers.findIndex((h) => h.includes('phone') || h.includes('mobile'));

      const newLeads: any[] = [];
      for (let i = 1; i < rows.length; i++) {
        if (!rows[i].trim()) continue;
        const cols = rows[i]
          .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
          .map((c) => c.replace(/^"|"$/g, '').trim());
        const name = nameIdx !== -1 && cols[nameIdx] ? cols[nameIdx] : 'Unknown';
        const email = emailIdx !== -1 && cols[emailIdx] ? cols[emailIdx] : '';
        const phone = phoneIdx !== -1 && cols[phoneIdx] ? cols[phoneIdx] : '';
        if (name !== 'Unknown' || email) {
          newLeads.push({
            name,
            email,
            phone,
            interest: 'CSV Import',
            status: 'New',
            labels: ['General Contacts', 'Recently Imported'],
            isSpam: false,
            isTrashed: false,
          });
        }
      }

      if (newLeads.length > 0) {
        await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leads: newLeads }),
        });
        fetchLeads();
        alert(`Successfully imported ${newLeads.length} leads.`);
      } else {
        alert('Could not find valid rows to import.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const displayLeads = useMemo(() => {
    let list = [...leads];
    if (viewMode === 'my_crm') {
      const advisorKey = user?.agentKey;
      if (advisorKey === 'mark' || advisorKey === 'rachael') {
        list = list.filter(
          (l) =>
            l.assignedAdvisor === advisorKey ||
            l.assignedAdvisor === 'both' ||
            !l.assignedAdvisor ||
            (user?.id && l.ownerId === user.id)
        );
      } else if (user?.id) {
        list = list.filter((l) => l.ownerId === user.id || !l.ownerId);
      }
    }

    if (activeLabel === 'Trash') {
      list = list.filter((l) => l.isTrashed);
    } else {
      list = list.filter((l) => !l.isTrashed);
      if (activeLabel !== 'All Contacts') {
        list = list.filter((l) => (l.labels || l.lists || []).includes(activeLabel));
      }
    }

    if (statusFilter !== 'All') {
      list = list.filter((l) => (l.status || 'New') === statusFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (l) =>
          (l.name && String(l.name).toLowerCase().includes(q)) ||
          (l.firstName && String(l.firstName).toLowerCase().includes(q)) ||
          (l.lastName && String(l.lastName).toLowerCase().includes(q)) ||
          (l.email && String(l.email).toLowerCase().includes(q)) ||
          (l.phone && String(l.phone).toLowerCase().includes(q)) ||
          (l.interest && String(l.interest).toLowerCase().includes(q))
      );
    }

    if (sortBy === 'name') {
      list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    } else if (sortBy === 'unread') {
      list.sort((a, b) => (b.unreadChatCount || 0) - (a.unreadChatCount || 0));
    } else {
      list.sort(
        (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
      );
    }

    return list;
  }, [leads, user, viewMode, activeLabel, statusFilter, searchQuery, sortBy]);

  const handleExportCsv = () => {
    if (displayLeads.length === 0) return alert('No leads to export in this view.');
    const headers = ['Name', 'Email', 'Phone', 'Status', 'Interest/Source', 'Date', 'Labels'];
    const rows = displayLeads.map((lead) => {
      const dateStr = new Date(lead.date || Date.now()).toLocaleDateString('en-US');
      const labelsStr = (lead.labels || lead.lists || []).join('; ');
      return [
        `"${lead.name || ''}"`,
        `"${lead.email || ''}"`,
        `"${lead.phone || ''}"`,
        `"${lead.status || 'New'}"`,
        `"${lead.interest || ''}"`,
        `"${dateStr}"`,
        `"${labelsStr}"`,
      ].join(',');
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `leads_export_${activeLabel.replace(/\s+/g, '_').toLowerCase()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleLeadSelection = (id: any) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedLeadIds.length === displayLeads.length && displayLeads.length > 0) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(displayLeads.map((l) => l.id));
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-[1600px] w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">CRM Contacts</h1>
          <p className="text-xs text-slate-500">
            Client pipeline, 1-tap texting, &amp; VIP instant chat
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowToolsMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Tools &amp; Sync &#9662;
            </button>
            {showToolsMenu && (
              <div
                onClick={() => setShowToolsMenu(false)}
                className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 z-40 space-y-1 text-xs font-semibold text-slate-700"
              >
                <button
                  type="button"
                  onClick={() => {
                    setGoogleSyncMsg('');
                    setGoogleSyncNeedsReconnect(false);
                    setIsGoogleSyncOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-amber-50 text-amber-900 text-left"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Google Workspace Sync
                </button>
                <button
                  type="button"
                  onClick={() => setIsRoutingMenuOpen(true)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-left"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Website Form Routing
                </button>
                <button
                  type="button"
                  onClick={() => csvInputRef.current?.click()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-left"
                >
                  <Upload className="w-3.5 h-3.5" /> Import CSV Contacts
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-left"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
            )}
          </div>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            id="btn-add-lead"
            type="button"
            onClick={() => setIsAddingLead(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#319795] text-white text-xs font-bold hover:bg-[#2c8583] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Contact
          </button>
        </div>
      </div>

      <div className="space-y-4">
          {/* Clean Search & Filter Bar */}
          <section className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, email, phone, or interest..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:bg-white focus:border-[#319795]"
                />
              </div>

              {/* Filters & View Toggles */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      Status: {s}
                    </option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  <option value="newest">Newest</option>
                  <option value="name">Name A–Z</option>
                  <option value="unread">Unread VIP Chat</option>
                </select>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('cards')}
                    title="Card Grid View"
                    className={`p-1.5 rounded-lg ${
                      layoutMode === 'cards'
                        ? 'bg-white text-[#319795] shadow-xs'
                        : 'text-slate-400'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('table')}
                    title="Compact Table View"
                    className={`p-1.5 rounded-lg ${
                      layoutMode === 'table'
                        ? 'bg-white text-[#319795] shadow-xs'
                        : 'text-slate-400'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Compact Horizontal Label Filter Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setActiveLabel('All Contacts');
                  setSelectedLeadIds([]);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  activeLabel === 'All Contacts'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                All Contacts
                <span className="opacity-70 text-[11px]">
                  ({leads.filter((l) => !l.isTrashed).length})
                </span>
              </button>

              {labelsData
                .filter((l) => l.name !== 'Trash')
                .map((lbl) => {
                  const active = activeLabel === lbl.name;
                  return (
                    <button
                      key={lbl.name}
                      type="button"
                      onClick={() => {
                        setActiveLabel(lbl.name);
                        setSelectedLeadIds([]);
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: lbl.color || '#319795' }}
                      />
                      {lbl.name}
                    </button>
                  );
                })}

              <button
                type="button"
                onClick={() => {
                  setActiveLabel('Trash');
                  setSelectedLeadIds([]);
                }}
                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  activeLabel === 'Trash'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Trash2 className="w-3 h-3" /> Trash (
                {leads.filter((l) => l.isTrashed).length})
              </button>

              <button
                type="button"
                onClick={() => setIsCreatingLabel(true)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-dashed border-slate-300 text-slate-500 hover:text-slate-800 hover:border-slate-400"
              >
                <Plus className="w-3 h-3" /> New Label
              </button>
            </div>
          </section>

          {/* Selection & Bulk Actions Bar */}
          {displayLeads.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={
                      selectedLeadIds.length > 0 &&
                      selectedLeadIds.length === displayLeads.length
                    }
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-[#319795] focus:ring-[#319795]"
                  />
                  Select All ({displayLeads.length})
                </label>

                {selectedLeadIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#319795]">
                      {selectedLeadIds.length} selected
                    </span>

                    <div className="relative" ref={bulkMenuRef}>
                      <button
                        type="button"
                        onClick={() => setShowBulkLabelMenu((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Tag className="w-3 h-3" /> Label
                      </button>
                      {showBulkLabelMenu && (
                        <div className="absolute left-0 mt-1 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-30 max-h-64 overflow-y-auto">
                          {labelsData
                            .filter((l) => l.name !== 'Trash')
                            .map((lbl) => (
                              <button
                                key={lbl.name}
                                type="button"
                                onClick={() => handleBulkToggleLabel(lbl.name)}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: lbl.color || '#319795' }}
                                />
                                <span className="truncate">{lbl.name}</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>

                    {activeLabel === 'Trash' ? (
                      <>
                        <button
                          type="button"
                          onClick={restoreSelected}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={deleteSelectedPermanently}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                        >
                          Delete Permanently
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={trashSelected}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                      >
                        <Trash2 className="w-3 h-3" /> Trash
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Contacts Area */}
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
              <RefreshCw className="w-5 h-5 animate-spin text-[#319795] mx-auto mb-2" />
              Loading contacts...
            </div>
          ) : displayLeads.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
              <p className="text-sm font-bold text-slate-700 mb-1">No contacts match this view</p>
              <p className="text-xs text-slate-500 mb-4">
                Try clearing filters or add a new lead to get started.
              </p>
              <button
                type="button"
                onClick={() => setIsAddingLead(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#319795] text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" /> Add Lead
              </button>
            </div>
          ) : layoutMode === 'cards' ? (
            /* MULTI-COLUMN CARD GRID */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {displayLeads.map((lead) => {
                const isSelected = selectedLeadIds.includes(lead.id);
                const leadLabels: string[] = lead.labels || lead.lists || [];
                const visibleLabels = leadLabels.slice(0, 2);
                const extraLabels = leadLabels.length - visibleLabels.length;
                const cleanPhone = String(lead.phone || '').replace(/[^+\d]/g, '');
                const fullName =
                  [lead.firstName, lead.lastName].filter(Boolean).join(' ') ||
                  lead.name ||
                  'Unnamed Contact';

                return (
                  <div
                    key={lead.id}
                    onClick={() => router.push(`/clickme/crm/${lead.id}`)}
                    className={`group cursor-pointer bg-white rounded-2xl border p-4 transition-all hover:shadow-md flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-[#319795] ring-2 ring-[#319795]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-2.5">
                      {/* Top row: Checkbox + Name + Status */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleLeadSelection(lead.id)}
                            className="mt-1 rounded border-slate-300 text-[#319795] focus:ring-[#319795]"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-slate-900 truncate group-hover:text-[#319795] transition-colors">
                              {fullName}
                            </h3>
                            <p className="text-xs text-slate-500 truncate">
                              {lead.interest || 'General Inquiry'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              STATUS_STYLE[lead.status || 'New'] || STATUS_STYLE.New
                            }`}
                          >
                            {lead.status || 'New'}
                          </span>
                          {(lead.isDummyTest || String(lead.name || '').includes('[DUMMY')) && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                              Dummy Test Lead
                            </span>
                          )}
                          {(lead.unreadChatCount || 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                              {lead.unreadChatCount} new chat
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Contact Info */}
                      <div className="space-y-1 text-xs text-slate-600 pl-6">
                        {lead.email && <div className="truncate">{lead.email}</div>}
                        {lead.phone && <div className="font-medium text-slate-800">{lead.phone}</div>}
                        {lead.notes && (
                          <p className="text-[11px] text-slate-400 line-clamp-2 pt-0.5">
                            {lead.notes}
                          </p>
                        )}
                      </div>

                      {/* Compact Labels (max 2) */}
                      {(visibleLabels.length > 0 || lead.chatEnabled) && (
                        <div className="flex flex-wrap items-center gap-1 pl-6">
                          {lead.chatEnabled && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#e6fffa] text-[#285e61] text-[10px] font-bold">
                              VIP Chat
                            </span>
                          )}
                          {visibleLabels.map((lblName) => {
                            const def = labelsData.find((l) => l.name === lblName);
                            return (
                              <span
                                key={lblName}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-600 text-[10px] font-medium max-w-[130px] truncate"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: def?.color || '#319795' }}
                                />
                                <span className="truncate">{lblName}</span>
                              </span>
                            );
                          })}
                          {extraLabels > 0 && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              +{extraLabels}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 1-Tap Action Row */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-slate-100"
                    >
                      <div className="flex items-center gap-1">
                        {cleanPhone && (
                          <>
                            <a
                              href={`tel:${cleanPhone}`}
                              title="Call"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold"
                            >
                              <Phone className="w-3 h-3 text-[#319795]" /> Call
                            </a>
                            <a
                              href={`sms:${cleanPhone}`}
                              title="Text on iPhone / SMS"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
                            >
                              <MessageSquareText className="w-3 h-3" /> Text
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => router.push(`/clickme/crm/${lead.id}?tab=messages`)}
                          title="VIP Instant Messaging"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#e6fffa] hover:bg-[#d1faf0] text-[#285e61] text-[11px] font-bold"
                        >
                          <MessageCircle className="w-3 h-3" /> Chat
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => router.push(`/clickme/projects?newFromLead=${lead.id}`)}
                          className="text-[11px] font-bold text-slate-600 hover:text-slate-900"
                        >
                          + Project
                        </button>
                        <button
                          type="button"
                          onClick={() => router.push(`/clickme/crm/${lead.id}`)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#319795] hover:underline"
                        >
                          Profile <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* COMPACT RESPONSIVE TABLE */
            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="p-3 w-10"></th>
                    <th className="p-3">Client</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Phone &amp; Email</th>
                    <th className="p-3">Labels</th>
                    <th className="p-3 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {displayLeads.map((lead) => {
                    const isSelected = selectedLeadIds.includes(lead.id);
                    const cleanPhone = String(lead.phone || '').replace(/[^+\d]/g, '');
                    const leadLabels: string[] = (lead.labels || lead.lists || []).slice(0, 2);
                    const fullName =
                      [lead.firstName, lead.lastName].filter(Boolean).join(' ') ||
                      lead.name ||
                      'Unnamed Contact';
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => router.push(`/clickme/crm/${lead.id}`)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="p-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleLeadSelection(lead.id)}
                          />
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{fullName}</div>
                          <div className="text-[11px] text-slate-500">{lead.interest || '—'}</div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              STATUS_STYLE[lead.status || 'New'] || STATUS_STYLE.New
                            }`}
                          >
                            {lead.status || 'New'}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="font-medium text-slate-800">{lead.phone || '—'}</div>
                          <div className="text-slate-500">{lead.email || '—'}</div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {leadLabels.map((lblName) => (
                              <span
                                key={lblName}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]"
                              >
                                {lblName}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td
                          className="p-3 text-right space-x-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {cleanPhone && (
                            <a
                              href={`sms:${cleanPhone}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold"
                            >
                              Text
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => router.push(`/clickme/crm/${lead.id}`)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#e6fffa] text-[#285e61] text-[11px] font-bold"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
      </div>

      {/* ADD LEAD MODAL */}
      {isAddingLead && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setIsAddingLead(false)}
        >
          <form
            onSubmit={handleCreateLead}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg p-5 sm:p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Add New CRM Contact</h3>
              <button
                type="button"
                onClick={() => setIsAddingLead(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="First Name"
                value={newLead.firstName}
                onChange={(e) => setNewLead({ ...newLead, firstName: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                placeholder="Last Name"
                value={newLead.lastName}
                onChange={(e) => setNewLead({ ...newLead, lastName: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={newLead.email}
                onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="tel"
                placeholder="Phone"
                value={newLead.phone}
                onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={newLead.status}
                onChange={(e) => setNewLead({ ...newLead, status: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {STATUS_OPTIONS.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={newLead.assignedAdvisor}
                onChange={(e) => setNewLead({ ...newLead, assignedAdvisor: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="both">Mark &amp; Rachael</option>
                <option value="mark">Mark Davis</option>
                <option value="rachael">Rachael Garnett</option>
              </select>
              <input
                type="text"
                placeholder="Interest / Source"
                value={newLead.interest}
                onChange={(e) => setNewLead({ ...newLead, interest: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Notes..."
                value={newLead.notes}
                onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddingLead(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#319795] text-white text-xs font-bold hover:bg-[#2c8583]"
              >
                <Check className="w-4 h-4" /> Save Contact
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE LABEL MODAL */}
      {isCreatingLabel && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setIsCreatingLabel(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-xl space-y-4"
          >
            <h3 className="text-base font-extrabold text-slate-900">Create Label</h3>
            <input
              type="text"
              placeholder="Label name..."
              value={newLabelName}
              onChange={(e) => setNewLabelName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              {['#319795', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#059669', '#111827'].map(
                (color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewLabelColor(color)}
                    className={`w-7 h-7 rounded-full border-2 ${
                      newLabelColor === color ? 'border-slate-900 scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                )
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreatingLabel(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={createLabel}
                disabled={!newLabelName.trim()}
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORM ROUTING MODAL */}
      {isRoutingMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setIsRoutingMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Form Routing Engine</h3>
              <button
                type="button"
                onClick={() => setIsRoutingMenuOpen(false)}
                className="text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              {[
                'Commercial / Mixed-Use',
                'Showing Request',
                'Buying or Selling Consultation',
                'Developments Info',
                'Land & Acreage',
                'Strategic Partner',
                'General Question',
              ].map((formType) => {
                const currentLabels = formRouting[formType] || [];
                return (
                  <div
                    key={formType}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="text-xs font-bold text-slate-900">Form: {formType}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {labelsData
                        .filter((l) => l.name !== 'Trash')
                        .map((lbl) => (
                          <label
                            key={lbl.name}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={currentLabels.includes(lbl.name)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setFormRouting((prev) => ({
                                  ...prev,
                                  [formType]: checked
                                    ? [...currentLabels, lbl.name]
                                    : currentLabels.filter((x) => x !== lbl.name),
                                }));
                              }}
                            />
                            {lbl.name}
                          </label>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRoutingMenuOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveFormRouting}
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Save Routing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GOOGLE WORKSPACE SYNC MODAL */}
      {isGoogleSyncOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsGoogleSyncOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Google Workspace CRM Sync
              </h3>
              <button
                type="button"
                onClick={() => setIsGoogleSyncOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              New CRM leads, website inquiries, and Open House sign-ins automatically sync to Google Contacts once enabled.
            </p>
            {googleSyncMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border flex flex-wrap items-center justify-between gap-2 ${
                  googleSyncNeedsReconnect
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                <span>{googleSyncMsg}</span>
                {googleSyncNeedsReconnect && (
                  <a
                    href="/clickme/communications"
                    className="px-2.5 py-1 rounded-lg bg-amber-900 text-white text-[11px] font-bold"
                  >
                    Connect Google &rarr;
                  </a>
                )}
              </div>
            )}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={googleSyncBusy}
                onClick={async () => {
                  setGoogleSyncBusy(true);
                  setGoogleSyncMsg('');
                  setGoogleSyncNeedsReconnect(false);
                  try {
                    const [lblRes, pushRes, pullRes] = await Promise.all([
                      fetch('/api/google/labels-sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ account: 'both', direction: 'sync_all' }),
                      }),
                      fetch('/api/google/contacts', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'push_leads' }),
                      }),
                      fetch('/api/google/contacts', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'pull_contacts' }),
                      }),
                    ]);
                    const [lData, pushData, pullData] = await Promise.all([
                      lblRes.json().catch(() => ({})),
                      pushRes.json().catch(() => ({})),
                      pullRes.json().catch(() => ({})),
                    ]);
                    if (!lblRes.ok || !pushRes.ok || !pullRes.ok) {
                      setGoogleSyncNeedsReconnect(
                        Boolean(
                          lData.needsReconnect ||
                            pushData.needsReconnect ||
                            pullData.needsReconnect
                        )
                      );
                      setGoogleSyncMsg(
                        lData.error ||
                          pushData.error ||
                          pullData.error ||
                          'Could not run full sync.'
                      );
                    } else {
                      fetchLabels();
                      fetchLeads();
                      setGoogleSyncMsg(
                        `Full Sync Complete! Labels pushed: ${
                          lData.pushedCount || 0
                        }, Contacts pushed: ${
                          pushData.createdCount || 0
                        }, Contacts imported: ${pullData.importedCount || 0}.`
                      );
                    }
                  } finally {
                    setGoogleSyncBusy(false);
                  }
                }}
                className="w-full text-left p-3.5 rounded-xl bg-slate-900 text-amber-300 hover:bg-slate-800 disabled:opacity-50"
              >
                <div className="text-sm font-extrabold">Full 2-Way Sync (Labels + Contacts)</div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  Syncs color labels, tags lead emails, and syncs Contacts both ways
                </div>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={googleSyncBusy}
                  onClick={async () => {
                    setGoogleSyncBusy(true);
                    setGoogleSyncMsg('');
                    try {
                      const res = await fetch('/api/google/contacts', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'push_leads' }),
                      });
                      const d = await res.json();
                      setGoogleSyncMsg(
                        res.ok
                          ? `Pushed ${d.createdCount || 0} leads to Google Contacts.`
                          : d.error || 'Push failed'
                      );
                    } finally {
                      setGoogleSyncBusy(false);
                    }
                  }}
                  className="p-3 rounded-xl border border-slate-200 text-left text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  Push CRM → Google Contacts
                </button>
                <button
                  type="button"
                  disabled={googleSyncBusy}
                  onClick={async () => {
                    setGoogleSyncBusy(true);
                    setGoogleSyncMsg('');
                    try {
                      const res = await fetch('/api/google/contacts', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'pull_contacts' }),
                      });
                      const d = await res.json();
                      if (res.ok) fetchLeads();
                      setGoogleSyncMsg(
                        res.ok
                          ? `Imported ${d.importedCount || 0} contacts from Google.`
                          : d.error || 'Pull failed'
                      );
                    } finally {
                      setGoogleSyncBusy(false);
                    }
                  }}
                  className="p-3 rounded-xl border border-slate-200 text-left text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  Pull Google Contacts → CRM
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NetworkCRM() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-sm text-slate-500">
          Loading CRM...
        </div>
      }
    >
      <NetworkCRMContent />
    </Suspense>
  );
}
