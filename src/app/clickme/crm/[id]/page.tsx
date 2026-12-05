'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Phone,
  MessageSquareText,
  Mail,
  MessageCircle,
  Save,
  Trash2,
  Plus,
  X,
  Copy,
  Check,
  RefreshCw,
  Send,
  ShieldCheck,
  ShieldOff,
  CheckSquare,
  Sparkles,
  ExternalLink,
  Building2,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'client' | 'advisor';
  senderName: string;
  text: string;
  createdAt: string;
}

interface ChatThread {
  leadId: string;
  token: string;
  enabled: boolean;
  messages: ChatMessage[];
  unreadForTeam: number;
  updatedAt: string;
}

const STATUS_OPTIONS = [
  'New',
  'Contacted',
  'Showing',
  'Under Contract',
  'Closed',
  'Nurture',
  'Cold',
];

const STATUS_BADGE: Record<string, string> = {
  New: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Contacted: 'bg-sky-50 text-sky-700 border-sky-200',
  Showing: 'bg-amber-50 text-amber-800 border-amber-200',
  'Under Contract': 'bg-purple-50 text-purple-700 border-purple-200',
  Closed: 'bg-slate-900 text-white border-slate-900',
  Nurture: 'bg-teal-50 text-teal-700 border-teal-200',
  Cold: 'bg-slate-100 text-slate-600 border-slate-200',
};

function CrmProfileContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const leadId = params?.id ? String(params.id) : '';

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'overview' | 'messages' | 'emails' | 'actions'>(
    initialTab === 'messages' || initialTab === 'emails' || initialTab === 'actions'
      ? initialTab
      : 'overview'
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lead, setLead] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [labelsData, setLabelsData] = useState<any[]>([]);
  const [allListings, setAllListings] = useState<any[]>([]);

  // Custom field quick add
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldVal, setNewFieldVal] = useState('');

  // Property attach modal
  const [attachTarget, setAttachTarget] = useState<'listingsToShow' | 'listingsShown' | 'watchlist' | null>(null);
  const [listingSearch, setListingSearch] = useState('');

  // VIP Instant Messaging state
  const [chatThread, setChatThread] = useState<ChatThread | null>(null);
  const [chatUrl, setChatUrl] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Emails state
  const [emails, setEmails] = useState<any[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [emailComposerOpen, setEmailComposerOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  // Quick follow-up task state
  const [todoTitle, setTodoTitle] = useState('');
  const [todoAssignee, setTodoAssignee] = useState<'mark' | 'rachael' | 'both'>('both');
  const [creatingTodo, setCreatingTodo] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchLeadData = useCallback(async () => {
    if (!leadId) return;
    setLoading(true);
    try {
      const [leadRes, lblRes, listRes] = await Promise.all([
        fetch(`/api/leads/${encodeURIComponent(leadId)}`, { cache: 'no-store' }),
        fetch('/api/labels', { cache: 'no-store' }),
        fetch('/api/listings', { cache: 'no-store' }),
      ]);
      const leadJson = await leadRes.json().catch(() => ({}));
      if (leadRes.ok && leadJson.lead) {
        const l = leadJson.lead;
        setLead(l);
        setForm({
          firstName: l.firstName || (l.name ? String(l.name).split(' ')[0] : ''),
          lastName: l.lastName || (l.name ? String(l.name).split(' ').slice(1).join(' ') : ''),
          email: l.email || '',
          phone: l.phone || '',
          status: l.status || 'New',
          interest: l.interest || '',
          assignedAdvisor: l.assignedAdvisor || 'both',
          isShared: l.isShared !== false,
          notes: l.notes || '',
          labels: l.labels || l.lists || [],
          customFields: l.customFields || {},
          listingsToShow: l.listingsToShow || [],
          listingsShown: l.listingsShown || [],
          watchlist: l.watchlist || [],
        });
      }
      const lblJson = await lblRes.json().catch(() => ({}));
      if (Array.isArray(lblJson.labels)) setLabelsData(lblJson.labels);
      const listJson = await listRes.json().catch(() => []);
      if (Array.isArray(listJson)) setAllListings(listJson);
      else if (Array.isArray(listJson?.listings)) setAllListings(listJson.listings);
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  const fetchChat = useCallback(async (markRead = false) => {
    if (!leadId) return;
    try {
      const res = await fetch(
        `/api/crm/chat/${encodeURIComponent(leadId)}${markRead ? '?markRead=1' : ''}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = await res.json();
        setChatThread(data.thread || null);
        setChatUrl(data.chatUrl || null);
      }
    } catch {
      // ignore polling errors
    }
  }, [leadId]);

  useEffect(() => {
    fetchLeadData();
  }, [fetchLeadData]);

  useEffect(() => {
    fetchChat(activeTab === 'messages');
    if (activeTab !== 'messages') return;
    const id = setInterval(() => fetchChat(true), 5000);
    return () => clearInterval(id);
  }, [activeTab, fetchChat]);

  useEffect(() => {
    if (lead?.email && activeTab === 'emails') {
      setLoadingEmails(true);
      fetch(`/api/gmail?email=${encodeURIComponent(lead.email)}`)
        .then((r) => r.json())
        .then((d) => setEmails(Array.isArray(d.threads) ? d.threads : []))
        .catch(() => setEmails([]))
        .finally(() => setLoadingEmails(false));
    }
  }, [lead?.email, activeTab]);

  const handleSave = async () => {
    if (!leadId || saving) return;
    setSaving(true);
    try {
      const fullName = [form.firstName, form.lastName].filter(Boolean).join(' ').trim();
      const payload = {
        ...form,
        name: fullName || lead?.name || 'Unnamed Contact',
      };
      const res = await fetch(`/api/leads/${encodeURIComponent(leadId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.lead) {
        setLead(data.lead);
        showToast('Contact saved & synced to Google Contacts');
      } else {
        showToast(data.message || 'Failed to save changes');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTrash = async () => {
    if (!leadId) return;
    if (!confirm('Move this contact to Trash?')) return;
    await fetch(`/api/leads/${encodeURIComponent(leadId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isTrashed: true }),
    });
    router.push('/clickme/crm');
  };

  const toggleLabel = (labelName: string) => {
    const current: string[] = Array.isArray(form.labels) ? form.labels : [];
    const next = current.includes(labelName)
      ? current.filter((l) => l !== labelName)
      : [...current, labelName];
    setForm({ ...form, labels: next });
  };

  const runChatAction = async (action: string, extra: Record<string, any> = {}) => {
    if (!leadId) return;
    setChatLoading(true);
    try {
      const res = await fetch(`/api/crm/chat/${encodeURIComponent(leadId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Action failed');
        return;
      }
      if (data.thread) setChatThread(data.thread);
      if (data.chatUrl !== undefined) setChatUrl(data.chatUrl);
      if (action === 'enable') showToast('VIP Instant Messaging enabled');
      if (action === 'disable') showToast('VIP Instant Messaging disabled');
      if (action === 'regenerate') showToast('Private chat link regenerated');
      if (action === 'email_invite') showToast('Direct chat invite emailed to client');
    } finally {
      setChatLoading(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text || chatSending) return;
    setChatSending(true);
    try {
      const res = await fetch(`/api/crm/chat/${encodeURIComponent(leadId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', text }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.thread) {
        setChatThread(data.thread);
        setChatDraft('');
      } else {
        showToast(data.error || 'Failed to send');
      }
    } finally {
      setChatSending(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || !emailSubject.trim() || !emailBody.trim() || sendingEmail) return;
    setSendingEmail(true);
    try {
      const res = await fetch('/api/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: form.email,
          subject: emailSubject.trim(),
          message: emailBody.trim().replace(/\n/g, '<br/>'),
        }),
      });
      if (res.ok) {
        setEmailComposerOpen(false);
        setEmailSubject('');
        setEmailBody('');
        showToast('Email sent via Gmail');
        setActiveTab('emails');
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'Failed to send email');
      }
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCreateTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoTitle.trim() || creatingTodo) return;
    setCreatingTodo(true);
    try {
      const res = await fetch('/api/quick-todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: todoTitle.trim(), assignee: todoAssignee }),
      });
      if (res.ok) {
        setTodoTitle('');
        showToast('Follow-up added to Quick Tasks & Google Tasks');
      } else {
        showToast('Could not create follow-up task');
      }
    } finally {
      setCreatingTodo(false);
    }
  };

  const displayName =
    [form.firstName, form.lastName].filter(Boolean).join(' ') ||
    lead?.name ||
    'Client Profile';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase() || '')
    .join('') || 'DG';
  const cleanPhone = String(form.phone || '').replace(/[^+\d]/g, '');
  const smsInviteHref =
    cleanPhone && chatUrl
      ? `sms:${cleanPhone}?body=${encodeURIComponent(
          `Hi ${form.firstName || 'there'}, here is our private direct chat link with Davis & Garnett Real Estate: ${chatUrl}`
        )}`
      : cleanPhone
      ? `sms:${cleanPhone}`
      : '';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{displayName}</h1>
          <p className="text-xs text-slate-500">Full-Page CRM Profile</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/clickme/crm"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to CRM
          </Link>
          <button
            onClick={handleSave}
            disabled={saving || loading || !lead}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#319795] text-white text-xs font-bold hover:bg-[#2c8583] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      <div className="space-y-5">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 text-sm">
              <RefreshCw className="w-5 h-5 animate-spin text-[#319795] mx-auto mb-2" />
              Loading client profile...
            </div>
          ) : !lead ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
              <p className="text-base font-bold text-slate-800 mb-2">Contact not found</p>
              <Link
                href="/clickme/crm"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#319795] hover:underline"
              >
                <ArrowLeft className="w-4 h-4" /> Return to CRM Contacts
              </Link>
            </div>
          ) : (
            <>
              {/* Hero Summary Card */}
              <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#e6fffa] text-[#285e61] border border-[#b2f5ea] flex items-center justify-center font-extrabold text-lg shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                          {displayName}
                        </h2>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            STATUS_BADGE[form.status] || STATUS_BADGE.New
                          }`}
                        >
                          {form.status || 'New'}
                        </span>
                        {lead.isDummyTest && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            Sample Test Lead
                          </span>
                        )}
                        {chatThread?.enabled && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#e6fffa] text-[#285e61] border border-[#b2f5ea]">
                            <MessageCircle className="w-3 h-3" /> VIP Chat On
                          </span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                        {form.email && <span className="truncate">{form.email}</span>}
                        {form.phone && <span>{form.phone}</span>}
                        {form.interest && (
                          <span className="text-slate-700 font-medium">{form.interest}</span>
                        )}
                      </div>
                      {(form.labels || []).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {form.labels.map((lblName: string) => {
                            const def = labelsData.find((l) => l.name === lblName);
                            const color = def?.color || '#319795';
                            return (
                              <span
                                key={lblName}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 bg-slate-50 text-slate-700"
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: color }}
                                />
                                {lblName}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 1-Tap Mobile/Desktop Action Row */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {cleanPhone && (
                      <>
                        <a
                          href={`tel:${cleanPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#319795]" /> Call
                        </a>
                        <a
                          href={`sms:${cleanPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                        >
                          <MessageSquareText className="w-3.5 h-3.5" /> Text (iPhone/SMS)
                        </a>
                      </>
                    )}
                    {form.email && (
                      <button
                        type="button"
                        onClick={() => setEmailComposerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                      >
                        <Mail className="w-3.5 h-3.5 text-sky-600" /> Email
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('messages')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#e6fffa] text-[#285e61] border border-[#b2f5ea] text-xs font-bold hover:bg-[#d1faf0]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> VIP Chat
                      {(chatThread?.unreadForTeam || 0) > 0 && (
                        <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                          {chatThread?.unreadForTeam}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => router.push(`/clickme/projects?newFromLead=${leadId}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100"
                    >
                      <Plus className="w-3.5 h-3.5" /> Start Project
                    </button>
                    <button
                      type="button"
                      onClick={handleTrash}
                      title="Move to Trash"
                      className="inline-flex items-center justify-center p-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Responsive Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pt-4 mt-4 border-t border-slate-100">
                  {[
                    { id: 'overview', label: 'Overview & Edit' },
                    {
                      id: 'messages',
                      label: `Instant Messages${
                        (chatThread?.unreadForTeam || 0) > 0
                          ? ` (${chatThread?.unreadForTeam})`
                          : ''
                      }`,
                    },
                    { id: 'emails', label: 'Gmail Threads' },
                    { id: 'actions', label: 'Follow-Up & Tasks' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id as any)}
                      className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                        activeTab === t.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* TAB 1: OVERVIEW & EDIT */}
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="lg:col-span-2 space-y-5">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
                      <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                        Client Details &amp; Status
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            First Name
                          </label>
                          <input
                            type="text"
                            value={form.firstName || ''}
                            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Last Name
                          </label>
                          <input
                            type="text"
                            value={form.lastName || ''}
                            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Email
                          </label>
                          <input
                            type="email"
                            value={form.email || ''}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Mobile / Phone
                          </label>
                          <input
                            type="tel"
                            value={form.phone || ''}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Pipeline Status
                          </label>
                          <select
                            value={form.status || 'New'}
                            onChange={(e) => setForm({ ...form, status: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#319795]"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Assigned Advisor
                          </label>
                          <select
                            value={form.assignedAdvisor || 'both'}
                            onChange={(e) =>
                              setForm({ ...form, assignedAdvisor: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#319795]"
                          >
                            <option value="both">Mark &amp; Rachael (Team)</option>
                            <option value="mark">Mark Davis</option>
                            <option value="rachael">Rachael Garnett</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Interest / Source
                          </label>
                          <input
                            type="text"
                            value={form.interest || ''}
                            onChange={(e) => setForm({ ...form, interest: e.target.value })}
                            placeholder="e.g. Commercial Retail, Residential Buyer, Seller..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Internal Notes
                          </label>
                          <textarea
                            rows={4}
                            value={form.notes || ''}
                            onChange={(e) => setForm({ ...form, notes: e.target.value })}
                            placeholder="Preferences, showing feedback, financing timeline..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                          />
                        </div>
                      </div>

                      {lead.message && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900">
                          <div className="font-bold uppercase tracking-wider text-[10px] mb-1">
                            Original Inquiry Message
                          </div>
                          <p className="whitespace-pre-wrap">{lead.message}</p>
                        </div>
                      )}
                    </div>

                    {/* Custom Fields */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-3">
                      <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                        Custom Fields
                      </h2>
                      <div className="space-y-2">
                        {Object.entries(form.customFields || {}).map(([k, v]) => (
                          <div
                            key={k}
                            className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200"
                          >
                            <span className="text-xs font-bold text-slate-600 sm:w-40 shrink-0">
                              {k}
                            </span>
                            <input
                              type="text"
                              value={Array.isArray(v) ? v.join(', ') : String(v ?? '')}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  customFields: {
                                    ...(form.customFields || {}),
                                    [k]: e.target.value,
                                  },
                                })
                              }
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = { ...(form.customFields || {}) };
                                delete next[k];
                                setForm({ ...form, customFields: next });
                              }}
                              className="text-rose-500 hover:text-rose-700 p-1 self-end sm:self-center"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          placeholder="Field name (e.g. Budget)"
                          value={newFieldKey}
                          onChange={(e) => setNewFieldKey(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Value"
                          value={newFieldVal}
                          onChange={(e) => setNewFieldVal(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newFieldKey.trim()) return;
                            setForm({
                              ...form,
                              customFields: {
                                ...(form.customFields || {}),
                                [newFieldKey.trim()]: newFieldVal.trim(),
                              },
                            });
                            setNewFieldKey('');
                            setNewFieldVal('');
                          }}
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Field
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Compact Labels + Attached Properties */}
                  <div className="space-y-5">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                          Compact Labels
                        </h2>
                        <span className="text-[11px] text-slate-400">
                          {(form.labels || []).length} flagged
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {labelsData
                          .filter((l) => l.name !== 'Trash')
                          .map((lbl) => {
                            const active = (form.labels || []).includes(lbl.name);
                            return (
                              <button
                                key={lbl.name}
                                type="button"
                                onClick={() => toggleLabel(lbl.name)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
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
                      </div>
                    </div>

                    {/* Attached Listings */}
                    {(
                      [
                        { key: 'listingsToShow', title: 'Properties To Show' },
                        { key: 'listingsShown', title: 'Properties Shown' },
                        { key: 'watchlist', title: 'Client Watchlist' },
                      ] as const
                    ).map((bucket) => {
                      const ids: string[] = Array.isArray(form[bucket.key]) ? form[bucket.key] : [];
                      return (
                        <div
                          key={bucket.key}
                          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                              {bucket.title}
                            </h3>
                            <button
                              type="button"
                              onClick={() => setAttachTarget(bucket.key)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                            >
                              <Plus className="w-3 h-3" /> Attach
                            </button>
                          </div>
                          {ids.length === 0 ? (
                            <p className="text-xs text-slate-400 italic">No properties attached.</p>
                          ) : (
                            <div className="space-y-2">
                              {ids.map((id, idx) => {
                                const listing = allListings.find((l) => l.id === id);
                                if (!listing) return null;
                                return (
                                  <div
                                    key={`${id}-${idx}`}
                                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Building2 className="w-4 h-4 text-[#319795] shrink-0" />
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-800 truncate">
                                          {listing.streetAddress || listing.title}
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                          {listing.askingPrice || listing.askingRent} &middot;{' '}
                                          {listing.status}
                                        </div>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = [...ids];
                                        next.splice(idx, 1);
                                        setForm({ ...form, [bucket.key]: next });
                                      }}
                                      className="text-rose-500 hover:text-rose-700 p-1"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: OPT-IN INSTANT MESSAGES & SMS */}
              {activeTab === 'messages' && (
                <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-extrabold text-slate-900">
                          VIP Client Instant Messaging
                        </h2>
                        {chatThread?.enabled ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                            <ShieldCheck className="w-3.5 h-3.5" /> Enabled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold">
                            <ShieldOff className="w-3.5 h-3.5" /> Opt-In Off
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Only clients you explicitly enable receive a private direct chat link. You can revoke access anytime.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!chatThread?.enabled ? (
                        <button
                          type="button"
                          disabled={chatLoading}
                          onClick={() => runChatAction('enable')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#319795] text-white text-xs font-bold hover:bg-[#2c8583] disabled:opacity-50"
                        >
                          <ShieldCheck className="w-4 h-4" /> Enable VIP Chat for Client
                        </button>
                      ) : (
                        <>
                          {chatUrl && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(chatUrl);
                                  setCopiedLink(true);
                                  setTimeout(() => setCopiedLink(false), 2000);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                              >
                                {copiedLink ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                {copiedLink ? 'Copied' : 'Copy Link'}
                              </button>
                              <a
                                href={chatUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                              >
                                <ExternalLink className="w-3.5 h-3.5" /> Preview
                              </a>
                            </>
                          )}
                          {form.email && (
                            <button
                              type="button"
                              disabled={chatLoading}
                              onClick={() => runChatAction('email_invite')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                            >
                              <Mail className="w-3.5 h-3.5" /> Email Invite
                            </button>
                          )}
                          {smsInviteHref && (
                            <a
                              href={smsInviteHref}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                            >
                              <MessageSquareText className="w-3.5 h-3.5" /> Text Link (iPhone)
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={chatLoading}
                            onClick={() => runChatAction('regenerate')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Rotate Link
                          </button>
                          <button
                            type="button"
                            disabled={chatLoading}
                            onClick={() => runChatAction('disable')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                          >
                            <ShieldOff className="w-3.5 h-3.5" /> Disable
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {!chatThread?.enabled ? (
                    <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-8 text-center">
                      <p className="text-sm font-semibold text-slate-700 mb-1">
                        VIP Instant Messaging is not enabled for {displayName}
                      </p>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Enable VIP Chat above to generate a private direct messaging link you can email or text to this client.
                        {cleanPhone ? ' Or use "Text (iPhone/SMS)" above anytime to message directly from your phone.' : ''}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 h-[360px] overflow-y-auto space-y-3">
                        {(chatThread.messages || []).length === 0 ? (
                          <div className="h-full flex items-center justify-center text-xs text-slate-400">
                            No instant messages yet. Send the first message below or share the invite link!
                          </div>
                        ) : (
                          chatThread.messages.map((m) => {
                            const isAdvisor = m.sender === 'advisor';
                            return (
                              <div
                                key={m.id}
                                className={`flex flex-col ${
                                  isAdvisor ? 'items-end' : 'items-start'
                                }`}
                              >
                                <div
                                  className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words ${
                                    isAdvisor
                                      ? 'bg-[#319795] text-white rounded-br-md'
                                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-md'
                                  }`}
                                >
                                  {m.text}
                                </div>
                                <span className="text-[10px] text-slate-400 mt-1 px-1">
                                  {m.senderName} &middot;{' '}
                                  {new Date(m.createdAt).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <form onSubmit={handleSendChat} className="flex gap-2">
                        <input
                          type="text"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          placeholder={`Message ${displayName}...`}
                          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                        />
                        <button
                          type="submit"
                          disabled={chatSending || !chatDraft.trim()}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#319795] text-white text-xs font-bold hover:bg-[#2c8583] disabled:opacity-50"
                        >
                          <Send className="w-4 h-4" />
                          {chatSending ? 'Sending...' : 'Send'}
                        </button>
                      </form>
                    </div>
                  )}
                </section>
              )}

              {/* TAB 3: GMAIL THREADS */}
              {activeTab === 'emails' && (
                <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Gmail Communication History
                      </h2>
                      <p className="text-xs text-slate-500">
                        {form.email
                          ? `Synced threads matching ${form.email}`
                          : 'Add an email address on the Overview tab to sync Gmail threads.'}
                      </p>
                    </div>
                    {form.email && (
                      <button
                        type="button"
                        onClick={() => setEmailComposerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                      >
                        <Mail className="w-3.5 h-3.5" /> Compose Email
                      </button>
                    )}
                  </div>

                  {loadingEmails ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      Syncing Gmail threads...
                    </div>
                  ) : emails.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      No Gmail threads found for this contact yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {emails.map((thread: any, idx: number) => (
                        <div
                          key={thread.id || idx}
                          className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {thread.subject || '(No Subject)'}
                            </span>
                            <span className="text-[11px] text-slate-500 shrink-0">
                              {thread.date}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-2">{thread.snippet}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* TAB 4: FOLLOW-UP & GOOGLE TASKS */}
              {activeTab === 'actions' && (
                <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Quick Follow-Up &amp; Google Tasks
                    </h2>
                    <p className="text-xs text-slate-500">
                      Create a follow-up task synced directly to your portal checklist and Google Tasks.
                    </p>
                  </div>
                  <form onSubmit={handleCreateTodo} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={todoTitle}
                      onChange={(e) => setTodoTitle(e.target.value)}
                      placeholder={`Follow up with ${displayName}...`}
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#319795]"
                    />
                    <select
                      value={todoAssignee}
                      onChange={(e) => setTodoAssignee(e.target.value as any)}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                    >
                      <option value="both">Mark &amp; Rachael</option>
                      <option value="mark">Mark</option>
                      <option value="rachael">Rachael</option>
                    </select>
                    <button
                      type="submit"
                      disabled={creatingTodo || !todoTitle.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#319795] text-white text-xs font-bold hover:bg-[#2c8583] disabled:opacity-50"
                    >
                      <CheckSquare className="w-4 h-4" />
                      {creatingTodo ? 'Adding...' : 'Add Follow-Up Task'}
                    </button>
                  </form>
                </section>
              )}
            </>
          )}
      </div>

      {/* Attach Property Modal */}
      {attachTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setAttachTarget(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-slate-900">Attach Property</h3>
              <button
                type="button"
                onClick={() => setAttachTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Search address or title..."
              value={listingSearch}
              onChange={(e) => setListingSearch(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm mb-3"
            />
            <div className="flex-1 overflow-y-auto space-y-2">
              {allListings
                .filter(
                  (l) =>
                    !listingSearch ||
                    l.streetAddress?.toLowerCase().includes(listingSearch.toLowerCase()) ||
                    l.title?.toLowerCase().includes(listingSearch.toLowerCase())
                )
                .map((listing) => {
                  const listArr: string[] = form[attachTarget] || [];
                  const attached = listArr.includes(listing.id);
                  return (
                    <div
                      key={listing.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {listing.streetAddress || listing.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {listing.city}, {listing.state} &middot;{' '}
                          {listing.askingPrice || listing.askingRent}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={attached}
                        onClick={() => {
                          setForm({
                            ...form,
                            [attachTarget]: [...listArr, listing.id],
                          });
                          setAttachTarget(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#319795] text-white text-xs font-bold disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        {attached ? 'Attached' : 'Attach'}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Email Compose Modal */}
      {emailComposerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setEmailComposerOpen(false)}
        >
          <form
            onSubmit={handleSendEmail}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg p-5 shadow-xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#319795]" /> Email {displayName}
              </h3>
              <button
                type="button"
                onClick={() => setEmailComposerOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-slate-500">
              To: <strong className="text-slate-800">{form.email}</strong>
            </div>
            <input
              type="text"
              required
              placeholder="Subject..."
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <textarea
              required
              rows={6}
              placeholder="Write your message..."
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEmailComposerOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingEmail}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#319795] text-white text-xs font-bold hover:bg-[#2c8583] disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingEmail ? 'Sending...' : 'Send Email'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function CrmProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-sm text-slate-500">
          Loading Client Profile...
        </div>
      }
    >
      <CrmProfileContent />
    </Suspense>
  );
}
