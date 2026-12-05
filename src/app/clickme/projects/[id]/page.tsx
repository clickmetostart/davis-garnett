"use client";

import React, { useEffect, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Eye,
  Lock,
  Plus,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  ShieldAlert,
  Phone,
  Mail,
  MessageSquare,
  Calendar,
  FileText,
  Users,
  PhoneCall,
  X,
  ExternalLink,
  CheckSquare,
  Sparkles,
  Send,
  LayoutGrid,
  Home,
  Star,
  FolderOpen,
} from 'lucide-react';
import {
  PROJECT_STAGES,
  PROJECT_TYPE_LABELS,
  stripProjectForClient,
  type AssigneeRole,
  type ProjectDocument,
} from '@/types/projects';

function ProjectWorkspaceContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params?.id || '';

  const [project, setProject] = useState<ProjectDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'home' | 'todos' | 'messages' | 'dates' | 'docs' | 'tours' | 'team' | 'calls'>('home');
  const [previewClient, setPreviewClient] = useState(false);
  const [showAccessDrawer, setShowAccessDrawer] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Selected To-Do for Notes + Comments drawer
  const [selectedTodoRef, setSelectedTodoRef] = useState<{ listId: string; itemId: string } | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentVisible, setCommentVisible] = useState(false);

  // Add List / Inline To-Do states
  const [showAddList, setShowAddList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [newListVisible, setNewListVisible] = useState(false);
  const [inlineTodoTitles, setInlineTodoTitles] = useState<Record<string, string>>({});
  const [showCompletedMap, setShowCompletedMap] = useState<Record<string, boolean>>({});

  // Message Board states
  const [msgTitle, setMsgTitle] = useState('');
  const [msgCategory, setMsgCategory] = useState<'Update' | 'Announcement' | 'Question' | 'Decision'>('Update');
  const [msgBody, setMsgBody] = useState('');
  const [msgVisible, setMsgVisible] = useState(false);

  // Key Dates & Florida Contract Deadlines
  const [contractDateInput, setContractDateInput] = useState('');
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('');
  const [msNotes, setMsNotes] = useState('');
  const [msVisible, setMsVisible] = useState(false);

  // Docs & Links
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docCat, setDocCat] = useState<'Contract' | 'Inspection' | 'Disclosure' | 'Marketing' | 'Other'>('Contract');
  const [docNotes, setDocNotes] = useState('');
  const [docVisible, setDocVisible] = useState(false);

  // Deal Team Contact
  const [ctcRole, setCtcRole] = useState('Title / Closing Agent');
  const [ctcName, setCtcName] = useState('');
  const [ctcCompany, setCtcCompany] = useState('');
  const [ctcPhone, setCtcPhone] = useState('');
  const [ctcEmail, setCtcEmail] = useState('');
  const [ctcVisible, setCtcVisible] = useState(false);

  // Call Log
  const [callNoteDraft, setCallNoteDraft] = useState('');
  const [polishingMsg, setPolishingMsg] = useState(false);

  // Access settings draft
  const [pinDraft, setPinDraft] = useState('');
  const [expiresDraft, setExpiresDraft] = useState('');

  // Brand Asset Library Picker modal inside Docs & Links
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [brandAssets, setBrandAssets] = useState<Array<{ id: string; name: string; url: string | null; isDirectory: boolean }>>([]);

  // Home Tours (Buyers) & Weekly Seller Pulse (Sellers)
  const [tourAddress, setTourAddress] = useState('');
  const [tourPrice, setTourPrice] = useState('');
  const [tourDate, setTourDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [tourRating, setTourRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [tourStatus, setTourStatus] = useState<'Favorite' | 'Maybe' | 'Pass'>('Maybe');
  const [tourNotes, setTourNotes] = useState('');
  const [tourVisible, setTourVisible] = useState(true);

  const [pulseWeek, setPulseWeek] = useState(() => `Week of ${new Date().toISOString().slice(0, 10)}`);
  const [pulseShowings, setPulseShowings] = useState(0);
  const [pulseViews, setPulseViews] = useState(0);
  const [pulseFeedback, setPulseFeedback] = useState('');
  const [pulseActions, setPulseActions] = useState('');
  const [pulseNext, setPulseNext] = useState('');
  const [pulseVisible, setPulseVisible] = useState(true);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'home' || t === 'todos' || t === 'messages' || t === 'dates' || t === 'docs' || t === 'tours' || t === 'team' || t === 'calls') {
      setActiveTab(t);
    }
  }, [searchParams]);

  const loadProject = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/projects/${id}`);
      if (!res.ok) {
        setProject(null);
        return;
      }
      const data = await res.json();
      setProject(data.project);
      setPinDraft(data.project?.access?.pin || '');
      setExpiresDraft(data.project?.access?.expiresAt || '');
      setContractDateInput(data.project?.contractSignedDate || '');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const mutate = async (payload: Record<string, any>) => {
    const res = await fetch(`/api/projects/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.project) {
      setProject(data.project);
      setPinDraft(data.project?.access?.pin || '');
      setExpiresDraft(data.project?.access?.expiresAt || '');
      window.dispatchEvent(new Event('clickme:data-updated'));
    }
  };

  // Resolve selected todo
  const selectedTodoObj = (() => {
    if (!project || !selectedTodoRef) return null;
    const list = project.todoLists.find((l) => l.id === selectedTodoRef.listId);
    const item = list?.items.find((it) => it.id === selectedTodoRef.itemId);
    if (!list || !item) return null;
    return { list, item };
  })();

  useEffect(() => {
    if (selectedTodoObj) {
      setNotesDraft(selectedTodoObj.item.notes || '');
    }
  }, [selectedTodoObj?.item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const copyPortalUrl = () => {
    if (!project || typeof window === 'undefined') return;
    const url = `${window.location.origin}/portal/${project.access.shareToken}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return <div className="p-8 text-sm text-gray-500">Loading project workspace...</div>;
  }

  if (!project) {
    return (
      <div className="p-8 text-center space-y-3">
        <h1 className="text-xl font-bold">Project Not Found</h1>
        <Link href="/clickme/projects" className="text-sm font-bold text-[#9A7D3A] underline">
          ← Back to Client Projects
        </Link>
      </div>
    );
  }

  const stages = PROJECT_STAGES[project.type] || PROJECT_STAGES.internal;
  const stageIdx = Math.max(0, stages.indexOf(project.stage));
  const clientPreviewData = previewClient ? stripProjectForClient(project) : null;

  return (
    <div className="min-h-screen bg-[#f5f3ef] pb-20">
      {/* Sticky Project Header + Stage Bar + Kill-Switch Bar */}
      <div className="bg-white border-b border-gray-200 px-5 sm:px-8 py-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <Link
                href="/clickme/projects"
                className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-gray-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Projects
              </Link>
              <span className="text-gray-300">/</span>
              <span className="px-2 py-0.5 rounded bg-gray-900 text-white text-[10px] font-bold uppercase">
                {PROJECT_TYPE_LABELS[project.type]}
              </span>
              {project.status !== 'active' && (
                <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-[10px] font-bold uppercase">
                  {project.status}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-tight">
              {project.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 mt-1.5">
              <span className="font-bold text-gray-900">{project.clientName}</span>
              {project.propertyAddress && <span>· {project.propertyAddress}</span>}
              {project.clientPhone && (
                <a href={`tel:${project.clientPhone}`} className="inline-flex items-center gap-1 text-[#9A7D3A] font-semibold hover:underline">
                  <Phone className="w-3 h-3" /> {project.clientPhone}
                </a>
              )}
              {project.clientEmail && (
                <a href={`mailto:${project.clientEmail}`} className="inline-flex items-center gap-1 text-[#9A7D3A] font-semibold hover:underline">
                  <Mail className="w-3 h-3" /> {project.clientEmail}
                </a>
              )}
            </div>
          </div>

          {/* Right Controls: Preview as Client + Copy Link + Kill Switch Drawer */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewClient(!previewClient)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${previewClient
                ? 'bg-[#111111] text-[#D4AF37] border-[#111111]'
                : 'bg-white text-gray-700 border-gray-200 hover:border-[#D4AF37]'
                }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {previewClient ? 'Exit Client Preview' : 'Preview as Client'}
            </button>

            <button
              type="button"
              onClick={copyPortalUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fdf8eb] border border-[#D4AF37]/50 text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copied Portal Link!' : 'Copy Client Link'}
            </button>

            <button
              type="button"
              onClick={() => setShowAccessDrawer(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${project.access.status === 'active'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : project.access.status === 'paused'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-red-50 text-red-700 border-red-200'
                }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Portal: {project.access.status === 'active' ? 'Active' : project.access.status === 'paused' ? 'Paused' : 'Cut Off'}
            </button>
          </div>
        </div>

        {/* Clickable Stage Pipeline Bar */}
        <div className="bg-[#fbfaf7] border border-gray-200 rounded-xl p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider mb-2">
            <span className="text-[#9A7D3A]">Deal Stage (Tap Any Step): {project.stage}</span>
            <div className="flex items-center gap-2">
              {stageIdx >= 0 && stageIdx < stages.length - 1 && (
                <button
                  type="button"
                  onClick={() => mutate({ action: 'update_meta', stage: stages[stageIdx + 1] })}
                  className="px-2.5 py-1 rounded-lg bg-[#111111] text-[#D4AF37] text-[10px] font-bold hover:bg-gray-800 cursor-pointer"
                >
                  Move to Next Step &rarr;
                </button>
              )}
              <span className="text-gray-400">
                {stageIdx + 1} / {stages.length}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {stages.map((st, idx) => {
              const active = idx === stageIdx;
              const passed = idx <= stageIdx;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => mutate({ action: 'update_meta', stage: st })}
                  className={`shrink-0 text-left px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${active
                      ? 'bg-[#111111] text-[#D4AF37]'
                      : passed
                        ? 'bg-[#D4AF37]/20 text-gray-800 hover:bg-[#D4AF37]/35'
                        : 'bg-white border border-gray-200 text-gray-500 hover:bg-gray-100'
                    }`}
                  title={st}
                >
                  {idx + 1}. {st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Navigation Tabs inside Project */}
        {!previewClient && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: 'home', label: 'Project Home', icon: LayoutGrid },
                { id: 'todos', label: 'To-Do Lists', icon: CheckSquare },
                { id: 'messages', label: `Message Board (${project.messages.length})`, icon: MessageSquare },
                { id: 'dates', label: `Key Dates (${project.milestones.length})`, icon: Calendar },
                { id: 'docs', label: `Docs & Assets (${project.docLinks.length})`, icon: FileText },
                {
                  id: 'tours',
                  label:
                    project.type === 'residential_buyer'
                      ? `Home Tours (${(project.homeTours || []).length})`
                      : `Weekly Pulse (${(project.sellerPulses || []).length})`,
                  icon: Home,
                },
                { id: 'team', label: `Deal Team (${project.dealTeam.length})`, icon: Users },
                { id: 'calls', label: `Call Log (${project.callLog.length})`, icon: PhoneCall },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${active
                      ? 'bg-[#111111] text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                      }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div className="hidden md:flex items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                <Lock className="w-3 h-3" /> Team Only
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Eye className="w-3 h-3" /> Client Sees
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* PREVIEW AS CLIENT MODE */}
        {previewClient && clientPreviewData ? (
          <div className="bg-white rounded-3xl border-2 border-[#D4AF37] shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  Live Client View Preview
                </span>
                <h2 className="text-base font-bold">
                  This is 100% of what {clientPreviewData.clientName} can see right now
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewClient(false)}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#111111] text-xs font-bold cursor-pointer"
              >
                Back to Agent View
              </button>
            </div>
            <div className="p-6 space-y-6">
              {clientPreviewData.todoLists.length === 0 &&
                clientPreviewData.messages.length === 0 &&
                clientPreviewData.milestones.length === 0 &&
                clientPreviewData.docLinks.length === 0 ? (
                <div className="p-10 text-center text-sm text-gray-500 border-2 border-dashed border-gray-200 rounded-2xl">
                  Nothing is shared with the client yet! Flip any list, task, update, or date to{' '}
                  <strong className="text-emerald-700">Client Sees</strong> and it will appear here immediately.
                </div>
              ) : (
                <>
                  {clientPreviewData.todoLists.map((l) => (
                    <div key={l.id} className="border border-gray-200 rounded-2xl overflow-hidden">
                      <div className="px-4 py-3 bg-[#fbfaf7] border-b border-gray-100 font-bold text-sm">
                        {l.title}
                      </div>
                      <div className="divide-y divide-gray-100">
                        {l.items.map((it) => (
                          <div key={it.id} className="px-4 py-3 flex items-center justify-between text-sm">
                            <span className={it.completed ? 'line-through text-gray-400' : 'text-gray-900 font-medium'}>
                              {it.completed ? '☑' : '☐'} {it.title}
                            </span>
                            <span className="text-[11px] text-gray-400">
                              {it.clientCanCheck ? 'Client can check off' : 'View only'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {clientPreviewData.messages.map((m) => (
                    <div key={m.id} className="p-4 border border-gray-200 rounded-2xl">
                      <div className="font-bold text-sm">{m.title}</div>
                      <p className="text-xs text-gray-600 mt-1 whitespace-pre-wrap">{m.body}</p>
                    </div>
                  ))}
                  {clientPreviewData.milestones.length > 0 && (
                    <div className="border border-gray-200 rounded-2xl overflow-hidden">
                      <div className="px-4 py-3 bg-[#fbfaf7] border-b border-gray-100 font-bold text-sm">
                        Key Dates &amp; Milestones
                      </div>
                      <div className="divide-y divide-gray-100">
                        {clientPreviewData.milestones.map((ms) => (
                          <div key={ms.id} className="px-4 py-3 flex items-center justify-between text-sm">
                            <span className={ms.completed ? 'line-through text-gray-400' : 'text-gray-900 font-medium'}>
                              {ms.title}
                            </span>
                            <span className="text-xs font-semibold text-[#9A7D3A]">{ms.date}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {clientPreviewData.docLinks.length > 0 && (
                    <div className="border border-gray-200 rounded-2xl overflow-hidden">
                      <div className="px-4 py-3 bg-[#fbfaf7] border-b border-gray-100 font-bold text-sm">
                        Shared Documents
                      </div>
                      <div className="divide-y divide-gray-100">
                        {clientPreviewData.docLinks.map((d) => (
                          <div key={d.id} className="px-4 py-3 flex items-center justify-between text-sm">
                            <span className="font-medium text-gray-900">{d.title}</span>
                            <a href={d.url} target="_blank" rel="noreferrer" className="text-xs font-bold text-[#9A7D3A] underline">
                              Open
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {(clientPreviewData.dealTeam || []).length > 0 && (
                    <div className="border border-gray-200 rounded-2xl p-4 space-y-2">
                      <div className="font-bold text-sm">Your Deal Team</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {clientPreviewData.dealTeam.map((tm: any) => (
                          <div key={tm.id} className="p-2.5 rounded-xl bg-gray-50 text-xs">
                            <div className="font-bold text-gray-900">{tm.name}</div>
                            <div className="text-gray-500">{tm.role}{tm.phone ? ` · ${tm.phone}` : ''}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {((clientPreviewData.homeTours || []).length > 0 || (clientPreviewData.sellerPulses || []).length > 0) && (
                    <div className="border border-gray-200 rounded-2xl p-4 text-xs text-gray-600">
                      <strong className="text-gray-900">Activity Feed:</strong>{' '}
                      {(clientPreviewData.homeTours || []).length} home tour(s) &middot;{' '}
                      {(clientPreviewData.sellerPulses || []).length} weekly seller pulse update(s) shared.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            {activeTab !== 'home' && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-200 hover:border-[#D4AF37] text-xs font-bold text-gray-700 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Project Home
                </button>
              </div>
            )}

            {/* BASECAMP 6-CARD PROJECT HOME HUB */}
            {activeTab === 'home' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <button
                  type="button"
                  onClick={() => setActiveTab('todos')}
                  className="text-left bg-white rounded-2xl border border-gray-200 hover:border-[#D4AF37] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[#fdf8eb] text-[#9A7D3A] flex items-center justify-center">
                        <CheckSquare className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-gray-400">
                        {project.todoLists.reduce((a, l) => a + l.items.filter((i) => i.completed).length, 0)}/
                        {project.todoLists.reduce((a, l) => a + l.items.length, 0)} done
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900">To-Do Lists</h3>
                    <div className="mt-2 space-y-1.5">
                      {project.todoLists.slice(0, 2).map((l) => (
                        <div key={l.id} className="text-xs text-gray-600 truncate">
                          • {l.title} ({l.items.filter((i) => !i.completed).length} open)
                        </div>
                      ))}
                      {project.todoLists.length === 0 && (
                        <div className="text-xs text-gray-400">No lists yet — click to add</div>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#9A7D3A]">Open To-Dos →</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('messages')}
                  className="text-left bg-white rounded-2xl border border-gray-200 hover:border-[#D4AF37] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <MessageSquare className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-gray-400">{project.messages.length} posts</span>
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900">Message Board</h3>
                    <div className="mt-2 space-y-1.5">
                      {project.messages.slice(0, 2).map((m) => (
                        <div key={m.id} className="text-xs text-gray-600 truncate">
                          • {m.title}
                        </div>
                      ))}
                      {project.messages.length === 0 && (
                        <div className="text-xs text-gray-400">Post client updates or team notes</div>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#9A7D3A]">Open Message Board →</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('dates')}
                  className="text-left bg-white rounded-2xl border border-gray-200 hover:border-[#D4AF37] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-gray-400">{project.milestones.length} dates</span>
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900">Key Dates &amp; Deadlines</h3>
                    <div className="mt-2 space-y-1.5">
                      {project.milestones.slice(0, 2).map((ms) => (
                        <div key={ms.id} className="text-xs text-gray-600 truncate">
                          • {ms.date}: {ms.title}
                        </div>
                      ))}
                      {project.milestones.length === 0 && (
                        <div className="text-xs text-gray-400">1-click standard closing timeline</div>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#9A7D3A]">Open Schedule →</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('docs')}
                  className="text-left bg-white rounded-2xl border border-gray-200 hover:border-[#D4AF37] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <FileText className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-gray-400">{project.docLinks.length} files</span>
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900">Docs &amp; Asset Library</h3>
                    <div className="mt-2 space-y-1.5">
                      {project.docLinks.slice(0, 2).map((d) => (
                        <div key={d.id} className="text-xs text-gray-600 truncate">
                          • {d.title}
                        </div>
                      ))}
                      {project.docLinks.length === 0 && (
                        <div className="text-xs text-gray-400">Attach PDFs, links &amp; brand assets</div>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#9A7D3A]">Open Docs &amp; Assets →</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('tours')}
                  className="text-left bg-white rounded-2xl border border-gray-200 hover:border-[#D4AF37] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                        <Home className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-gray-400">
                        {project.type === 'residential_buyer'
                          ? `${(project.homeTours || []).length} homes`
                          : `${(project.sellerPulses || []).length} reports`}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900">
                      {project.type === 'residential_buyer' ? 'Home Tour Scorecard' : 'Weekly Seller Pulse'}
                    </h3>
                    <p className="text-xs text-gray-500 mt-2">
                      {project.type === 'residential_buyer'
                        ? 'Save homes toured and let your buyer rate favorites right in their portal.'
                        : 'Share weekly showing counts, views, and buyer feedback in 1 click.'}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#9A7D3A]">Open Tracker →</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('calls')}
                  className="text-left bg-white rounded-2xl border border-gray-200 hover:border-[#D4AF37] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                        <PhoneCall className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-gray-400">
                        {project.callLog.length} calls · {project.dealTeam.length} contacts
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900">Call Log &amp; Deal Team</h3>
                    <div className="mt-2 space-y-1.5">
                      {project.callLog.slice(0, 1).map((c) => (
                        <div key={c.id} className="text-xs text-gray-600 truncate">
                          • {c.note}
                        </div>
                      ))}
                      {project.callLog.length === 0 && (
                        <div className="text-xs text-gray-400">Private call notes + lender/title contacts</div>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#9A7D3A]">Open Call Log →</span>
                </button>
              </div>
            )}

            {/* TAB 1: BASECAMP TO-DO LISTS */}
            {activeTab === 'todos' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="text-xs text-gray-500 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                      <Lock className="w-3 h-3" /> Team Only (Default)
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                      <Eye className="w-3 h-3" /> Client Sees
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAddList(!showAddList)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> New To-Do List
                  </button>
                </div>

                {showAddList && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newListTitle.trim()) return;
                      await mutate({
                        action: 'add_list',
                        title: newListTitle.trim(),
                        description: newListDesc.trim(),
                        visibleToClient: newListVisible,
                      });
                      setNewListTitle('');
                      setNewListDesc('');
                      setNewListVisible(false);
                      setShowAddList(false);
                    }}
                    className="bg-white rounded-2xl border border-[#D4AF37] p-5 shadow-sm space-y-3"
                  >
                    <input
                      type="text"
                      value={newListTitle}
                      onChange={(e) => setNewListTitle(e.target.value)}
                      placeholder="List title (e.g., Inspection Repairs & Credits)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold"
                      autoFocus
                    />
                    <input
                      type="text"
                      value={newListDesc}
                      onChange={(e) => setNewListDesc(e.target.value)}
                      placeholder="Optional short description..."
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setNewListVisible(!newListVisible)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${newListVisible
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                      >
                        {newListVisible ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        {newListVisible ? 'Client Can See List' : 'Team Only List'}
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddList(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold text-gray-500"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-bold cursor-pointer"
                        >
                          Add List
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {project.todoLists
                  .filter((l) => !l.archived)
                  .map((list) => {
                    const openItems = list.items.filter((i) => !i.completed);
                    const doneItems = list.items.filter((i) => i.completed);
                    const showDone = Boolean(showCompletedMap[list.id]);

                    return (
                      <div
                        key={list.id}
                        className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden"
                      >
                        {/* List Header */}
                        <div className="px-5 py-4 bg-[#fbfaf7] border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-base sm:text-lg font-extrabold text-gray-900">
                                {list.title}
                              </h3>
                              <span className="text-xs font-bold text-gray-400">
                                ({doneItems.length}/{list.items.length})
                              </span>
                            </div>
                            {list.description && (
                              <p className="text-xs text-gray-500 mt-0.5">{list.description}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                mutate({
                                  action: 'update_list',
                                  listId: list.id,
                                  visibleToClient: !list.visibleToClient,
                                })
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${list.visibleToClient
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                            >
                              {list.visibleToClient ? (
                                <>
                                  <Eye className="w-3.5 h-3.5" /> Client Sees List
                                </>
                              ) : (
                                <>
                                  <Lock className="w-3.5 h-3.5" /> Team Only List
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => mutate({ action: 'delete_list', listId: list.id })}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 cursor-pointer"
                              title="Delete list"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Open Items */}
                        <div className="divide-y divide-gray-100">
                          {openItems.map((item) => (
                            <div
                              key={item.id}
                              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/70"
                            >
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    mutate({
                                      action: 'toggle_todo',
                                      listId: list.id,
                                      itemId: item.id,
                                      completed: true,
                                    })
                                  }
                                  className="mt-0.5 text-gray-400 hover:text-emerald-600 shrink-0 cursor-pointer"
                                >
                                  <Circle className="w-5 h-5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedTodoRef({ listId: list.id, itemId: item.id })
                                  }
                                  className="text-left min-w-0 flex-1 cursor-pointer"
                                >
                                  <div className="text-sm font-semibold text-gray-900">
                                    {item.title}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-gray-500">
                                    {item.notes && (
                                      <span className="text-gray-500 truncate max-w-xs">
                                        Notes added
                                      </span>
                                    )}
                                    {item.comments.length > 0 && (
                                      <span className="inline-flex items-center gap-1 text-[#9A7D3A] font-semibold">
                                        <MessageSquare className="w-3 h-3" /> {item.comments.length}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              </div>

                              {/* Inline Controls: Assignee, Due Date, Client Sees, Client Can Check */}
                              <div className="flex flex-wrap items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
                                <select
                                  value={item.assignee}
                                  onChange={(e) =>
                                    mutate({
                                      action: 'update_todo',
                                      listId: list.id,
                                      itemId: item.id,
                                      assignee: e.target.value as AssigneeRole,
                                    })
                                  }
                                  className="px-2 py-1 rounded-lg border border-gray-200 text-[11px] font-semibold bg-white"
                                >
                                  <option value="mark">Mark</option>
                                  <option value="rachael">Rachael</option>
                                  <option value="client">Client</option>
                                  <option value="unassigned">Unassigned</option>
                                </select>

                                <input
                                  type="date"
                                  value={item.dueDate || ''}
                                  onChange={(e) =>
                                    mutate({
                                      action: 'update_todo',
                                      listId: list.id,
                                      itemId: item.id,
                                      dueDate: e.target.value,
                                    })
                                  }
                                  className="px-2 py-1 rounded-lg border border-gray-200 text-[11px] bg-white"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    mutate({
                                      action: 'update_todo',
                                      listId: list.id,
                                      itemId: item.id,
                                      visibleToClient: !item.visibleToClient,
                                    })
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${list.visibleToClient && item.visibleToClient
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                    }`}
                                  title={
                                    !list.visibleToClient
                                      ? 'Parent list is currently Team Only'
                                      : 'Toggle client visibility'
                                  }
                                >
                                  {item.visibleToClient ? (
                                    <Eye className="w-3 h-3" />
                                  ) : (
                                    <Lock className="w-3 h-3" />
                                  )}
                                  {item.visibleToClient ? 'Client Sees' : 'Team Only'}
                                </button>

                                {item.visibleToClient && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutate({
                                        action: 'update_todo',
                                        listId: list.id,
                                        itemId: item.id,
                                        clientCanCheck: !item.clientCanCheck,
                                      })
                                    }
                                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${item.clientCanCheck
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-gray-50 text-gray-500 border-gray-200'
                                      }`}
                                    title="Allow client to check this box in their portal"
                                  >
                                    {item.clientCanCheck ? '☑ Client Checks' : 'View Only'}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedTodoRef({ listId: list.id, itemId: item.id })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-600 hover:border-[#D4AF37] cursor-pointer"
                                >
                                  Notes
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    mutate({
                                      action: 'delete_todo',
                                      listId: list.id,
                                      itemId: item.id,
                                    })
                                  }
                                  className="p-1 text-gray-300 hover:text-red-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Inline Add To-Do */}
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const t = (inlineTodoTitles[list.id] || '').trim();
                            if (!t) return;
                            await mutate({
                              action: 'add_todo',
                              listId: list.id,
                              title: t,
                              visibleToClient: false,
                            });
                            setInlineTodoTitles((prev) => ({ ...prev, [list.id]: '' }));
                          }}
                          className="px-5 py-3 bg-gray-50/70 border-t border-gray-100 flex items-center gap-2"
                        >
                          <Plus className="w-4 h-4 text-gray-400 shrink-0" />
                          <input
                            type="text"
                            value={inlineTodoTitles[list.id] || ''}
                            onChange={(e) =>
                              setInlineTodoTitles((prev) => ({ ...prev, [list.id]: e.target.value }))
                            }
                            placeholder="Add a to-do and press Enter (starts Team Only)..."
                            className="flex-1 bg-transparent text-sm outline-none placeholder:text-gray-400"
                          />
                          {inlineTodoTitles[list.id]?.trim() && (
                            <button
                              type="submit"
                              className="px-3 py-1 rounded-lg bg-[#111111] text-white text-xs font-bold cursor-pointer"
                            >
                              Add
                            </button>
                          )}
                        </form>

                        {/* Collapsible Completed Items */}
                        {doneItems.length > 0 && (
                          <div className="border-t border-gray-100 px-5 py-2.5 bg-gray-50/40">
                            <button
                              type="button"
                              onClick={() =>
                                setShowCompletedMap((prev) => ({
                                  ...prev,
                                  [list.id]: !showDone,
                                }))
                              }
                              className="text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                            >
                              {showDone
                                ? `Hide ${doneItems.length} completed`
                                : `Show ${doneItems.length} completed`}
                            </button>
                            {showDone && (
                              <div className="mt-2 space-y-1.5">
                                {doneItems.map((it) => (
                                  <div
                                    key={it.id}
                                    className="flex items-center justify-between gap-2 text-xs text-gray-400"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        mutate({
                                          action: 'toggle_todo',
                                          listId: list.id,
                                          itemId: it.id,
                                          completed: false,
                                        })
                                      }
                                      className="flex items-center gap-2 hover:text-gray-700 cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                      <span className="line-through">{it.title}</span>
                                    </button>
                                    {it.completedBy && <span>by {it.completedBy}</span>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}

            {/* TAB 2: MESSAGE BOARD */}
            {activeTab === 'messages' && (
              <div className="space-y-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!msgTitle.trim() || !msgBody.trim()) return;
                    await mutate({
                      action: 'add_message',
                      title: msgTitle.trim(),
                      category: msgCategory,
                      body: msgBody.trim(),
                      visibleToClient: msgVisible,
                    });
                    setMsgTitle('');
                    setMsgBody('');
                    setMsgVisible(false);
                  }}
                  className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-gray-900">Post a Message / Update</h3>
                    <button
                      type="button"
                      disabled={polishingMsg || !msgBody.trim()}
                      onClick={async () => {
                        setPolishingMsg(true);
                        try {
                          const res = await fetch('/api/ai/assist', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'client_update',
                              notes: msgBody,
                              clientName: project.clientName,
                              projectTitle: project.title,
                              stage: project.stage,
                            }),
                          });
                          const d = await res.json();
                          if (res.ok && d.text) setMsgBody(d.text);
                        } finally {
                          setPolishingMsg(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fdf8eb] border border-[#D4AF37]/50 text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      {polishingMsg ? 'Polishing...' : 'Polish With Gemini AI'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={msgTitle}
                      onChange={(e) => setMsgTitle(e.target.value)}
                      placeholder="Headline (e.g., Inspection Results & Next Steps)"
                      className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold"
                    />
                    <select
                      value={msgCategory}
                      onChange={(e) => setMsgCategory(e.target.value as any)}
                      className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                    >
                      <option value="Update">Update</option>
                      <option value="Announcement">Announcement</option>
                      <option value="Question">Question</option>
                      <option value="Decision">Decision</option>
                    </select>
                  </div>
                  <textarea
                    rows={4}
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder="Write your update or internal strategy note..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                  />
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setMsgVisible(!msgVisible)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${msgVisible
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                    >
                      {msgVisible ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {msgVisible ? 'Client Can See Update' : 'Team Only Note'}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold cursor-pointer"
                    >
                      Post Message
                    </button>
                  </div>
                </form>

                {project.messages.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-bold uppercase mr-2">
                          {m.category}
                        </span>
                        <span className="text-base font-bold text-gray-900">{m.title}</span>
                        <div className="text-xs text-gray-400 mt-0.5">
                          Posted by {m.authorName} on {new Date(m.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            mutate({
                              action: 'update_message',
                              messageId: m.id,
                              visibleToClient: !m.visibleToClient,
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${m.visibleToClient
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                        >
                          {m.visibleToClient ? <Eye className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          {m.visibleToClient ? 'Client Sees' : 'Team Only'}
                        </button>
                        <button
                          type="button"
                          onClick={() => mutate({ action: 'delete_message', messageId: m.id })}
                          className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {m.body}
                    </p>
                    {m.comments.length > 0 && (
                      <div className="pt-2 border-t border-gray-100 space-y-2">
                        {m.comments.map((c) => (
                          <div key={c.id} className="bg-gray-50 rounded-xl p-3 text-xs">
                            <span className="font-bold">{c.authorName}:</span> {c.body}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* TAB 3: KEY DATES & FLORIDA CONTRACT DEADLINES */}
            {activeTab === 'dates' && (
              <div className="space-y-5">
                {/* Auto-Fill Florida Contract Deadlines Box */}
                <div className="bg-[#fdf8eb] border border-[#D4AF37]/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                      <Sparkles className="w-4 h-4 text-[#9A7D3A]" />
                      Auto-Fill Florida Contract Deadlines
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">
                      Pick the date the contract was signed to automatically populate Deposit, Inspection, Condo/HOA, Loan Approval, Survey &amp; Closing dates (all start Team Only).
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="date"
                      value={contractDateInput}
                      onChange={(e) => setContractDateInput(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs font-semibold"
                    />
                    <button
                      type="button"
                      disabled={!contractDateInput}
                      onClick={() => {
                        if (
                          project.contractSignedDate === contractDateInput &&
                          project.milestones.length > 0 &&
                          !confirm('Florida deadlines for this contract date already exist. Generate again anyway?')
                        ) {
                          return;
                        }
                        mutate({
                          action: 'apply_contract_deadlines',
                          contractSignedDate: contractDateInput,
                        });
                      }}
                      className="px-4 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Generate Dates
                    </button>
                  </div>
                </div>

                {/* Add Single Milestone */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!msTitle.trim() || !msDate) return;
                    await mutate({
                      action: 'add_milestone',
                      title: msTitle.trim(),
                      date: msDate,
                      notes: msNotes.trim(),
                      visibleToClient: msVisible,
                    });
                    setMsTitle('');
                    setMsDate('');
                    setMsNotes('');
                    setMsVisible(false);
                  }}
                  className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                >
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Milestone Title
                    </label>
                    <input
                      type="text"
                      value={msTitle}
                      onChange={(e) => setMsTitle(e.target.value)}
                      placeholder="e.g., Appraisal Inspection"
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={msDate}
                      onChange={(e) => setMsDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMsVisible(!msVisible)}
                      className={`p-2 rounded-xl border cursor-pointer ${msVisible
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      title={msVisible ? 'Client Sees' : 'Team Only'}
                    >
                      {msVisible ? <Eye className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2 px-4 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
                    >
                      Add Date
                    </button>
                  </div>
                </form>

                {/* List of Milestones */}
                <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
                  {project.milestones.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500">
                      No key dates yet — add one above or use Auto-Fill Florida Contract Deadlines.
                    </div>
                  ) : (
                    project.milestones.map((ms) => (
                      <div key={ms.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              mutate({
                                action: 'update_milestone',
                                milestoneId: ms.id,
                                completed: !ms.completed,
                              })
                            }
                            className="text-gray-400 hover:text-emerald-600 cursor-pointer shrink-0"
                          >
                            {ms.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <Circle className="w-5 h-5" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <div
                              className={`text-sm font-bold ${ms.completed ? 'line-through text-gray-400' : 'text-gray-900'
                                }`}
                            >
                              {ms.title}
                            </div>
                            {ms.notes && <div className="text-xs text-gray-500">{ms.notes}</div>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-xs font-bold text-gray-800">
                            {ms.date}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              mutate({
                                action: 'update_milestone',
                                milestoneId: ms.id,
                                visibleToClient: !ms.visibleToClient,
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${ms.visibleToClient
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                          >
                            {ms.visibleToClient ? <Eye className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            {ms.visibleToClient ? 'Client Sees' : 'Team Only'}
                          </button>
                          <button
                            type="button"
                            onClick={() => mutate({ action: 'delete_milestone', milestoneId: ms.id })}
                            className="p-1 text-gray-300 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: DOCS & LINKS */}
            {activeTab === 'docs' && (
              <div className="space-y-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!docTitle.trim() || !docUrl.trim()) return;
                    await mutate({
                      action: 'add_doc',
                      title: docTitle.trim(),
                      url: docUrl.trim(),
                      category: docCat,
                      notes: docNotes.trim(),
                      visibleToClient: docVisible,
                    });
                    setDocTitle('');
                    setDocUrl('');
                    setDocNotes('');
                    setDocVisible(false);
                  }}
                  className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-gray-900">Add Document or Resource Link</h3>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch('/api/assets');
                        const data = await res.json();
                        setBrandAssets(Array.isArray(data) ? data : []);
                        setShowAssetPicker(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#fdf8eb] border border-[#D4AF37]/60 text-[#9A7D3A] text-xs font-bold cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Pick From Brand Asset Library
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Title (e.g., Executed Contract PDF)"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="url"
                      value={docUrl}
                      onChange={(e) => setDocUrl(e.target.value)}
                      placeholder="https://drive.google.com/... or DocuSign link"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                    <select
                      value={docCat}
                      onChange={(e) => setDocCat(e.target.value as any)}
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                    >
                      <option value="Contract">Contract</option>
                      <option value="Inspection">Inspection</option>
                      <option value="Disclosure">Disclosure</option>
                      <option value="Marketing">Marketing</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setDocVisible(!docVisible)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${docVisible
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                    >
                      {docVisible ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {docVisible ? 'Client Can See Link' : 'Team Only Link'}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
                    >
                      Save Link
                    </button>
                  </div>
                </form>

                <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
                  {project.docLinks.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500">
                      No links added yet.
                    </div>
                  ) : (
                    project.docLinks.map((d) => (
                      <div key={d.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 min-w-0 font-semibold text-sm text-gray-900 hover:text-[#9A7D3A]"
                        >
                          <ExternalLink className="w-4 h-4 shrink-0 text-[#9A7D3A]" />
                          <span className="truncate">{d.title}</span>
                          <span className="px-2 py-0.5 rounded bg-gray-100 text-[10px] font-bold text-gray-600">
                            {d.category}
                          </span>
                        </a>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              mutate({
                                action: 'update_doc',
                                docId: d.id,
                                visibleToClient: !d.visibleToClient,
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${d.visibleToClient
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                          >
                            {d.visibleToClient ? <Eye className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            {d.visibleToClient ? 'Client Sees' : 'Team Only'}
                          </button>
                          <button
                            type="button"
                            onClick={() => mutate({ action: 'delete_doc', docId: d.id })}
                            className="p-1 text-gray-300 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: DEAL TEAM CONTACTS */}
            {activeTab === 'team' && (
              <div className="space-y-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!ctcRole.trim() || !ctcName.trim()) return;
                    await mutate({
                      action: 'add_contact',
                      role: ctcRole.trim(),
                      name: ctcName.trim(),
                      company: ctcCompany.trim(),
                      phone: ctcPhone.trim(),
                      email: ctcEmail.trim(),
                      visibleToClient: ctcVisible,
                    });
                    setCtcName('');
                    setCtcCompany('');
                    setCtcPhone('');
                    setCtcEmail('');
                    setCtcVisible(false);
                  }}
                  className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3"
                >
                  <h3 className="text-sm font-bold text-gray-900">
                    Attach Deal Team Contact (Title, Lender, Inspector, Insurance, etc.)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={ctcRole}
                      onChange={(e) => setCtcRole(e.target.value)}
                      placeholder="Role (e.g., Title Closer)"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="text"
                      value={ctcName}
                      onChange={(e) => setCtcName(e.target.value)}
                      placeholder="Full Name *"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="text"
                      value={ctcCompany}
                      onChange={(e) => setCtcCompany(e.target.value)}
                      placeholder="Company"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="tel"
                      value={ctcPhone}
                      onChange={(e) => setCtcPhone(e.target.value)}
                      placeholder="Phone"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="email"
                      value={ctcEmail}
                      onChange={(e) => setCtcEmail(e.target.value)}
                      placeholder="Email"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setCtcVisible(!ctcVisible)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${ctcVisible
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                    >
                      {ctcVisible ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {ctcVisible ? 'Client Can See Contact' : 'Team Only Contact'}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
                    >
                      Add Contact
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {project.dealTeam.map((c) => (
                    <div
                      key={c.id}
                      className="bg-white rounded-2xl border border-gray-200 p-4 flex items-start justify-between gap-3"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A7D3A]">
                          {c.role}
                        </span>
                        <div className="font-bold text-gray-900">
                          {c.name} {c.company ? `· ${c.company}` : ''}
                        </div>
                        <div className="text-xs text-gray-500 mt-1 space-x-3">
                          {c.phone && <a href={`tel:${c.phone}`}>{c.phone}</a>}
                          {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            mutate({
                              action: 'update_contact',
                              contactId: c.id,
                              visibleToClient: !c.visibleToClient,
                            })
                          }
                          className={`p-1.5 rounded-lg border cursor-pointer ${c.visibleToClient
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                        >
                          {c.visibleToClient ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => mutate({ action: 'delete_contact', contactId: c.id })}
                          className="p-1.5 text-gray-300 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5B: HOME TOUR SCORECARD & WEEKLY SELLER PULSE */}
            {activeTab === 'tours' && (
              <div className="space-y-5">
                {project.type === 'residential_buyer' ? (
                  <>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!tourAddress.trim()) return;
                        await mutate({
                          action: 'add_home_tour',
                          address: tourAddress.trim(),
                          price: tourPrice.trim() || undefined,
                          dateVisited: tourDate,
                          rating: tourRating,
                          status: tourStatus,
                          notes: tourNotes.trim() || undefined,
                          visibleToClient: tourVisible,
                        });
                        setTourAddress('');
                        setTourPrice('');
                        setTourNotes('');
                      }}
                      className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3"
                    >
                      <h3 className="text-sm font-bold text-gray-900">Add a Home to Buyer Tour Scorecard</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          required
                          type="text"
                          value={tourAddress}
                          onChange={(e) => setTourAddress(e.target.value)}
                          placeholder="Address (e.g. 2410 Bayshore Blvd)"
                          className="sm:col-span-2 px-3 py-2 rounded-xl border border-gray-200 text-sm"
                        />
                        <input
                          type="text"
                          value={tourPrice}
                          onChange={(e) => setTourPrice(e.target.value)}
                          placeholder="Price (e.g. $1,250,000)"
                          className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="date"
                          value={tourDate}
                          onChange={(e) => setTourDate(e.target.value)}
                          className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                        />
                        <select
                          value={tourRating}
                          onChange={(e) => setTourRating(Number(e.target.value) as any)}
                          className="px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} Star{n > 1 ? 's' : ''}
                            </option>
                          ))}
                        </select>
                        <select
                          value={tourStatus}
                          onChange={(e) => setTourStatus(e.target.value as any)}
                          className="px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                        >
                          <option value="Favorite">Favorite</option>
                          <option value="Maybe">Maybe</option>
                          <option value="Pass">Pass</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        value={tourNotes}
                        onChange={(e) => setTourNotes(e.target.value)}
                        placeholder="Showing notes (pool, kitchen, layout, yard)..."
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                      />
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setTourVisible(!tourVisible)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${tourVisible
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                        >
                          {tourVisible ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          {tourVisible ? 'Client Can See & Rate' : 'Team Only'}
                        </button>
                        <button type="submit" className="px-5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer">
                          Save Home Tour
                        </button>
                      </div>
                    </form>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(project.homeTours || []).map((t) => (
                        <div key={t.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-extrabold text-gray-900">{t.address}</div>
                              <div className="text-xs text-gray-500">
                                {t.price || 'Price TBD'} · Toured {t.dateVisited}
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${t.status === 'Favorite'
                                ? 'bg-emerald-100 text-emerald-800'
                                : t.status === 'Maybe'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-gray-100 text-gray-600'
                                }`}
                            >
                              {t.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-[#D4AF37]">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className={`w-4 h-4 ${i < t.rating ? 'fill-[#D4AF37]' : 'text-gray-200'}`} />
                            ))}
                          </div>
                          {t.notes && <p className="text-xs text-gray-600">{t.notes}</p>}
                          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                            <button
                              type="button"
                              onClick={() =>
                                mutate({ action: 'update_home_tour', tourId: t.id, visibleToClient: !t.visibleToClient })
                              }
                              className="text-[11px] font-bold text-gray-600 hover:underline cursor-pointer"
                            >
                              {t.visibleToClient ? '👁 Shared with Client' : '🔒 Team Only'}
                            </button>
                            <button
                              type="button"
                              onClick={() => mutate({ action: 'delete_home_tour', tourId: t.id })}
                              className="text-gray-300 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await mutate({
                          action: 'add_seller_pulse',
                          weekOf: pulseWeek,
                          showingsCount: pulseShowings,
                          onlineViews: pulseViews,
                          feedbackSummary: pulseFeedback,
                          marketingActions: pulseActions,
                          nextSteps: pulseNext,
                          visibleToClient: pulseVisible,
                        });
                        setPulseFeedback('');
                        setPulseActions('');
                        setPulseNext('');
                      }}
                      className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3"
                    >
                      <h3 className="text-sm font-bold text-gray-900">Post Weekly Seller Marketing Pulse</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">
                            Week Of
                          </label>
                          <input
                            type="text"
                            value={pulseWeek}
                            onChange={(e) => setPulseWeek(e.target.value)}
                            placeholder="Week of..."
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">
                            Showings This Week
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={pulseShowings}
                            onChange={(e) => setPulseShowings(Number(e.target.value))}
                            placeholder="0"
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">
                            Online Views
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={pulseViews}
                            onChange={(e) => setPulseViews(Number(e.target.value))}
                            placeholder="0"
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                          />
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={pulseFeedback}
                        onChange={(e) => setPulseFeedback(e.target.value)}
                        placeholder="Showing & buyer feedback summary..."
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                      />
                      <textarea
                        rows={2}
                        value={pulseActions}
                        onChange={(e) => setPulseActions(e.target.value)}
                        placeholder="Marketing actions completed (ads, email blast, open house)..."
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                      />
                      <input
                        type="text"
                        value={pulseNext}
                        onChange={(e) => setPulseNext(e.target.value)}
                        placeholder="Next week's plan..."
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                      />
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setPulseVisible(!pulseVisible)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${pulseVisible
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                        >
                          {pulseVisible ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          {pulseVisible ? 'Client Can See Pulse' : 'Team Only'}
                        </button>
                        <button type="submit" className="px-5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer">
                          Save Weekly Pulse
                        </button>
                      </div>
                    </form>

                    <div className="space-y-3">
                      {(project.sellerPulses || []).map((sp) => (
                        <div key={sp.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="text-sm font-extrabold text-gray-900">{sp.weekOf}</div>
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                                {sp.showingsCount} Showings · {sp.onlineViews ?? 0} Views
                              </span>
                              <button
                                type="button"
                                onClick={() => mutate({ action: 'delete_seller_pulse', pulseId: sp.id })}
                                className="text-gray-300 hover:text-red-500 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          {sp.feedbackSummary && (
                            <p className="text-xs text-gray-700">
                              <strong>Feedback:</strong> {sp.feedbackSummary}
                            </p>
                          )}
                          {sp.marketingActions && (
                            <p className="text-xs text-gray-700">
                              <strong>Marketing Done:</strong> {sp.marketingActions}
                            </p>
                          )}
                          {sp.nextSteps && (
                            <p className="text-xs text-gray-700">
                              <strong>Next Steps:</strong> {sp.nextSteps}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 6: CALL & SHOWING TOUCH LOG (TEAM ONLY) */}
            {activeTab === 'calls' && (
              <div className="space-y-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!callNoteDraft.trim()) return;
                    await mutate({ action: 'add_call_log', note: callNoteDraft.trim() });
                    setCallNoteDraft('');
                  }}
                  className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900">Log a Call, Text, or Showing Note</h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-bold">
                      <Lock className="w-3 h-3" /> Always Team Only
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={callNoteDraft}
                    onChange={(e) => setCallNoteDraft(e.target.value)}
                    placeholder="Quick note (clears Silence Radar automatically)..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
                    >
                      Log Touch
                    </button>
                  </div>
                </form>

                <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
                  {project.callLog.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500">No logged calls or showings yet.</div>
                  ) : (
                    project.callLog.map((c) => (
                      <div key={c.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-gray-900">
                            {c.authorName}{' '}
                            <span className="text-gray-400 font-normal">
                              · {new Date(c.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 mt-1 whitespace-pre-wrap">{c.note}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => mutate({ action: 'delete_call_log', callId: c.id })}
                          className="p-1 text-gray-300 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* TO-DO DETAIL DRAWER (MULTI-LINE NOTES + THREADED COMMENTS WITH TEAM WHISPER MODE) */}
      {selectedTodoObj && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex justify-end"
          onClick={() => setSelectedTodoRef(null)}
        >
          <div
            className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#fbfaf7] border-b border-gray-200 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9A7D3A]">
                {selectedTodoObj.list.title}
              </span>
              <button
                type="button"
                onClick={() => setSelectedTodoRef(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{selectedTodoObj.item.title}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${selectedTodoObj.list.visibleToClient && selectedTodoObj.item.visibleToClient
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                  >
                    {selectedTodoObj.list.visibleToClient && selectedTodoObj.item.visibleToClient ? (
                      <>
                        <Eye className="w-3 h-3" /> Client Sees This To-Do
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3" /> Team Only
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Multi-line Notes */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
                  Task Notes (Shared if Task Is Shared)
                </label>
                <textarea
                  rows={5}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add helpful context, vendor phone numbers, gate codes, or instructions..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-[#fbfaf7] focus:bg-white"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={async () => {
                      setSavingNotes(true);
                      await mutate({
                        action: 'update_todo',
                        listId: selectedTodoObj.list.id,
                        itemId: selectedTodoObj.item.id,
                        notes: notesDraft,
                      });
                      setSavingNotes(false);
                    }}
                    className="px-4 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-bold cursor-pointer"
                  >
                    {savingNotes ? 'Saving...' : 'Save Notes'}
                  </button>
                </div>
              </div>

              {/* Threaded Comments with Team Whisper vs Client Sees */}
              <div className="space-y-3 pt-4 border-t border-gray-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Comments &amp; Whisper Notes ({selectedTodoObj.item.comments.length})
                </h3>

                {selectedTodoObj.item.comments.map((c) => (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${c.visibleToClient
                      ? 'bg-white border-gray-200'
                      : 'bg-amber-50/70 border-amber-200'
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-gray-900">
                        {c.authorName}{' '}
                        {c.authorRole === 'client' && (
                          <span className="text-emerald-700 font-semibold">(Client)</span>
                        )}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {c.authorRole === 'agent' && (
                          <button
                            type="button"
                            onClick={() =>
                              mutate({
                                action: 'toggle_comment_visibility',
                                listId: selectedTodoObj.list.id,
                                itemId: selectedTodoObj.item.id,
                                commentId: c.id,
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${c.visibleToClient
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-100 text-amber-900'
                              }`}
                          >
                            {c.visibleToClient ? (
                              <>
                                <Eye className="w-2.5 h-2.5" /> Client Sees
                              </>
                            ) : (
                              <>
                                <Lock className="w-2.5 h-2.5" /> Team Whisper
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            mutate({
                              action: 'delete_todo_comment',
                              listId: selectedTodoObj.list.id,
                              itemId: selectedTodoObj.item.id,
                              commentId: c.id,
                            })
                          }
                          className="text-gray-300 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-gray-700 whitespace-pre-wrap">{c.body}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Add Comment Box */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!commentDraft.trim()) return;
                await mutate({
                  action: 'add_todo_comment',
                  listId: selectedTodoObj.list.id,
                  itemId: selectedTodoObj.item.id,
                  body: commentDraft.trim(),
                  visibleToClient: commentVisible,
                });
                setCommentDraft('');
              }}
              className="p-4 border-t border-gray-200 bg-gray-50 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCommentVisible(!commentVisible)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${commentVisible
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                >
                  {commentVisible ? <Eye className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  {commentVisible ? 'Reply Visible to Client' : 'Team Whisper (Hidden From Client)'}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Write a comment or team whisper..."
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Brand Asset Library Picker Modal */}
      {showAssetPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAssetPicker(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">Pick From Brand Asset Library</h3>
              <button type="button" onClick={() => setShowAssetPicker(false)} className="text-white/70 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[60vh] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {brandAssets
                .filter((a) => !a.isDirectory && a.url)
                .map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setDocTitle(a.name);
                      setDocUrl(`${window.location.origin}${a.url}`);
                      setShowAssetPicker(false);
                    }}
                    className="p-3 rounded-xl border border-gray-200 hover:border-[#D4AF37] text-left flex items-center gap-3 cursor-pointer"
                  >
                    <FileText className="w-5 h-5 text-[#9A7D3A] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-900 truncate">{a.name}</div>
                      <div className="text-[11px] text-gray-400 truncate">{a.url}</div>
                    </div>
                  </button>
                ))}
              {brandAssets.filter((a) => !a.isDirectory && a.url).length === 0 && (
                <p className="col-span-full text-xs text-gray-500 text-center py-8">
                  No files in Brand Asset Library root yet. Upload files in <strong>Asset Library &amp; Photos</strong> first.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CLIENT ACCESS & KILL-SWITCH DRAWER */}
      {showAccessDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAccessDrawer(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">Client Portal Access &amp; Kill Switch</h2>
                <p className="text-[11px] text-white/65">
                  Control when {project.clientName} can open their private link.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAccessDrawer(false)}
                className="p-1.5 rounded-lg text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Kill Switch Status Buttons */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Portal Access Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'active', label: 'Active', cls: 'bg-emerald-600 text-white' },
                    { id: 'paused', label: 'Paused', cls: 'bg-amber-500 text-white' },
                    { id: 'revoked', label: 'Cut Off', cls: 'bg-red-600 text-white' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => mutate({ action: 'update_access', status: st.id })}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${project.access.status === st.id
                        ? st.cls
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                        }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional PIN + Expiry */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Optional PIN
                  </label>
                  <input
                    type="text"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value)}
                    placeholder="None (1-tap link)"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Auto-Expire Date
                  </label>
                  <input
                    type="date"
                    value={expiresDraft}
                    onChange={(e) => setExpiresDraft(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  mutate({
                    action: 'update_access',
                    pin: pinDraft,
                    expiresAt: expiresDraft,
                  })
                }
                className="w-full py-2.5 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-[#D4AF37] hover:text-[#111111] cursor-pointer"
              >
                Save PIN &amp; Expiration Settings
              </button>

              {/* Regenerate Link */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
                <div className="text-xs text-gray-500">
                  <div>
                    Last client visit:{' '}
                    <strong>
                      {project.access.lastClientVisitAt
                        ? new Date(project.access.lastClientVisitAt).toLocaleString()
                        : 'Never'}
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => mutate({ action: 'regenerate_token' })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> New Link (Kills Old)
                </button>
              </div>

              {/* Archive / Delete Project */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    mutate({
                      action: 'update_meta',
                      status: project.status === 'archived' ? 'active' : 'archived',
                    })
                  }
                  className="text-xs font-bold text-gray-600 hover:text-gray-900 underline cursor-pointer"
                >
                  {project.status === 'archived' ? 'Restore Project' : 'Archive Project'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm('Permanently delete this project?')) return;
                    await fetch(`/api/projects/${project.id}`, { method: 'DELETE' });
                    router.push('/clickme/projects');
                  }}
                  className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProjectWorkspacePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Loading workspace...</div>}>
      <ProjectWorkspaceContent />
    </Suspense>
  );
}

