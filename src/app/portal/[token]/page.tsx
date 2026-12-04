"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  Circle,
  Lock,
  MessageSquare,
  Calendar,
  FileText,
  Users,
  Phone,
  Mail,
  ExternalLink,
  Send,
  X,
} from 'lucide-react';
import DavisGarnettLogo from '@/components/DavisGarnettLogo';
import type { ClientPortalProject } from '@/types/projects';
import type { PortalAdvisor } from '@/lib/portalConfig';

export default function BrandedClientPortalPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || '';

  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState<{ reason: string; advisors: PortalAdvisor[] } | null>(null);
  const [pinRequired, setPinRequired] = useState<{ projectTitle: string; clientName: string } | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [project, setProject] = useState<ClientPortalProject | null>(null);
  const [advisors, setAdvisors] = useState<PortalAdvisor[]>([]);

  // Active item detail drawer for notes & comments
  const [selectedTodo, setSelectedTodo] = useState<{
    listId: string;
    listTitle: string;
    item: ClientPortalProject['todoLists'][number]['items'][number];
  } | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [msgCommentDrafts, setMsgCommentDrafts] = useState<Record<string, string>>({});
  const [posting, setPosting] = useState(false);

  const fetchPortal = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/portal/${token}`);
      const data = await res.json();
      if (data.accessDenied) {
        setAccessDenied({ reason: data.reason || 'invalid', advisors: data.advisors || [] });
        setProject(null);
      } else if (data.pinRequired) {
        setPinRequired({ projectTitle: data.projectTitle, clientName: data.clientName });
        setAdvisors(data.advisors || []);
      } else if (data.project) {
        setProject(data.project);
        setAdvisors(data.advisors || []);
        setPinRequired(null);
        setAccessDenied(null);
      }
    } catch {
      setAccessDenied({ reason: 'invalid', advisors: [] });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPortal();
  }, [fetchPortal]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    const res = await fetch(`/api/portal/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify_pin', pin: pinInput.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPinError(data.error || 'Incorrect PIN.');
    } else if (data.project) {
      setProject(data.project);
      setAdvisors(data.advisors || []);
      setPinRequired(null);
    }
  };

  const toggleTodo = async (listId: string, itemId: string) => {
    const res = await fetch(`/api/portal/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_todo', listId, itemId }),
    });
    const data = await res.json();
    if (res.ok && data.project) {
      setProject(data.project);
      if (selectedTodo && selectedTodo.item.id === itemId) {
        const updatedList = data.project.todoLists.find((l: any) => l.id === listId);
        const updatedItem = updatedList?.items.find((it: any) => it.id === itemId);
        if (updatedItem) setSelectedTodo({ ...selectedTodo, item: updatedItem });
      }
    }
  };

  const addTodoComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTodo || !commentBody.trim()) return;
    setPosting(true);
    try {
      const res = await fetch(`/api/portal/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_comment',
          targetType: 'todo',
          listId: selectedTodo.listId,
          targetId: selectedTodo.item.id,
          body: commentBody.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        setProject(data.project);
        const updatedList = data.project.todoLists.find((l: any) => l.id === selectedTodo.listId);
        const updatedItem = updatedList?.items.find((it: any) => it.id === selectedTodo.item.id);
        if (updatedItem) setSelectedTodo({ ...selectedTodo, item: updatedItem });
        setCommentBody('');
      }
    } finally {
      setPosting(false);
    }
  };

  const addMessageComment = async (messageId: string) => {
    const body = (msgCommentDrafts[messageId] || '').trim();
    if (!body) return;
    const res = await fetch(`/api/portal/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add_comment',
        targetType: 'message',
        targetId: messageId,
        body,
      }),
    });
    const data = await res.json();
    if (res.ok && data.project) {
      setProject(data.project);
      setMsgCommentDrafts((prev) => ({ ...prev, [messageId]: '' }));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-gray-500">
        Loading your Davis &amp; Garnett Client Workspace...
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#D4AF37]/30 shadow-xl overflow-hidden text-center">
          <div className="bg-[#0b0a08] px-6 py-7 flex flex-col items-center">
            <DavisGarnettLogo variant="dark" className="w-44 mb-3" />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#D4AF37]">
              Private Client Workspace
            </span>
          </div>
          <div className="p-7 space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5 text-amber-700" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">
              {accessDenied.reason === 'paused'
                ? 'This Workspace Is Currently Paused'
                : accessDenied.reason === 'expired'
                ? 'This Client Link Has Expired'
                : 'Access Unavailable'}
            </h1>
            <p className="text-sm text-gray-600 leading-relaxed">
              This shared client link is no longer active. Please reach out directly to Mark Davis or Rachael Garnett if you need a fresh link.
            </p>
            {accessDenied.advisors.length > 0 && (
              <div className="pt-3 border-t border-gray-100 space-y-2 text-xs text-gray-700">
                {accessDenied.advisors.map((adv) => (
                  <div key={adv.key} className="font-semibold">
                    {adv.name} ·{' '}
                    <a href={`tel:${adv.phone}`} className="text-[#9A7D3A] underline">
                      {adv.phone}
                    </a>{' '}
                    ·{' '}
                    <a href={`mailto:${adv.email}`} className="text-[#9A7D3A] underline">
                      {adv.email}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (pinRequired) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#D4AF37]/30 shadow-xl overflow-hidden">
          <div className="bg-[#0b0a08] px-6 py-7 flex flex-col items-center text-center">
            <DavisGarnettLogo variant="dark" className="w-44 mb-3" />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#D4AF37]">
              Protected Client Workspace
            </span>
          </div>
          <form onSubmit={handlePinSubmit} className="p-7 space-y-4 text-center">
            <h1 className="text-lg font-bold text-gray-900">{pinRequired.projectTitle}</h1>
            <p className="text-xs text-gray-500">
              Prepared for <strong>{pinRequired.clientName}</strong>. Enter the access PIN shared by your advisor.
            </p>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter PIN"
              className="w-full text-center tracking-[0.35em] font-bold text-lg px-4 py-3 rounded-xl border border-gray-300"
              autoFocus
            />
            {pinError && <p className="text-xs font-semibold text-red-600">{pinError}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer"
            >
              Unlock Workspace
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!project) return null;

  const stageIdx = Math.max(0, project.stages.indexOf(project.stage));

  return (
    <div className="min-h-screen pb-16">
      {/* Branded Black & Gold Header */}
      <header className="bg-[#0b0a08] text-white border-b border-[#D4AF37]/35">
        <div className="max-w-4xl mx-auto px-5 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <DavisGarnettLogo variant="dark" className="w-36 mb-2" />
            <h1 className="text-xl sm:text-2xl font-bold text-white">{project.title}</h1>
            <p className="text-xs text-white/70 mt-0.5">
              Prepared for <span className="text-[#D4AF37] font-semibold">{project.clientName}</span>
              {project.propertyAddress ? ` · ${project.propertyAddress}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {advisors.map((adv) => (
              <div
                key={adv.key}
                className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-xs"
              >
                <div className="font-bold text-white">{adv.name}</div>
                <div className="flex items-center gap-3 mt-1 text-[#D4AF37]">
                  <a href={`tel:${adv.phone}`} className="inline-flex items-center gap-1 hover:underline">
                    <Phone className="w-3 h-3" /> {adv.phone}
                  </a>
                  <a href={`mailto:${adv.email}`} className="inline-flex items-center gap-1 hover:underline">
                    <Mail className="w-3 h-3" /> Email
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Visual Deal Stage Bar */}
        <div className="max-w-4xl mx-auto px-5 pb-5">
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider mb-2">
              <span className="text-[#D4AF37]">Current Stage: {project.stage}</span>
              <span className="text-white/50">
                Step {stageIdx + 1} of {project.stages.length}
              </span>
            </div>
            <div
              className="grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${project.stages.length}, minmax(0, 1fr))` }}
            >
              {project.stages.map((st, idx) => (
                <div key={st} className="space-y-1">
                  <div
                    className={`h-2 rounded-full ${
                      idx <= stageIdx ? 'bg-[#D4AF37]' : 'bg-white/15'
                    }`}
                  />
                  <div
                    className={`hidden sm:block text-[10px] truncate ${
                      idx === stageIdx ? 'text-white font-bold' : 'text-white/50'
                    }`}
                  >
                    {st}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Basecamp Paper Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-5 pt-7 space-y-6">
        {/* To-Do Lists */}
        <section className="space-y-4">
          {project.todoLists.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-gray-500">
              Your checklist items will appear here as Mark &amp; Rachael share them with you.
            </div>
          ) : (
            project.todoLists.map((list) => {
              const done = list.items.filter((i) => i.completed).length;
              return (
                <div
                  key={list.id}
                  className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-gray-100 bg-[#fbfaf7] flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-gray-900">{list.title}</h2>
                      {list.description && (
                        <p className="text-xs text-gray-500 mt-0.5">{list.description}</p>
                      )}
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-bold shrink-0">
                      {done}/{list.items.length} done
                    </span>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {list.items.map((item) => (
                      <div
                        key={item.id}
                        className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-gray-50/60"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {item.clientCanCheck ? (
                            <button
                              type="button"
                              onClick={() => toggleTodo(list.id, item.id)}
                              className="mt-0.5 text-gray-400 hover:text-emerald-600 shrink-0 cursor-pointer"
                              aria-label="Toggle task"
                            >
                              {item.completed ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                              ) : (
                                <Circle className="w-5 h-5" />
                              )}
                            </button>
                          ) : (
                            <div className="mt-0.5 shrink-0">
                              {item.completed ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                              ) : (
                                <Circle className="w-5 h-5 text-gray-300" />
                              )}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setSelectedTodo({ listId: list.id, listTitle: list.title, item })
                            }
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div
                              className={`text-sm font-semibold ${
                                item.completed ? 'line-through text-gray-400' : 'text-gray-900'
                              }`}
                            >
                              {item.title}
                            </div>
                            {item.notes && (
                              <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                                {item.notes}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-gray-500">
                              {item.dueDate && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                                  <Calendar className="w-3 h-3" /> Due {item.dueDate}
                                </span>
                              )}
                              {item.comments.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-[#9A7D3A] font-semibold">
                                  <MessageSquare className="w-3 h-3" /> {item.comments.length}{' '}
                                  comment{item.comments.length === 1 ? '' : 's'}
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setSelectedTodo({ listId: list.id, listTitle: list.title, item })
                          }
                          className="px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-600 hover:border-[#D4AF37] hover:text-[#9A7D3A] shrink-0 cursor-pointer"
                        >
                          Notes / Reply
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Updates / Message Board */}
        {project.messages.length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-[#fbfaf7] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#9A7D3A]" />
              <h2 className="text-base font-bold text-gray-900">Updates &amp; Messages</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {project.messages.map((msg) => (
                <div key={msg.id} className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-gray-900">{msg.title}</h3>
                    <span className="text-[11px] text-gray-400">
                      {msg.authorName} · {new Date(msg.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {msg.body}
                  </p>

                  {msg.comments.length > 0 && (
                    <div className="pl-3 border-l-2 border-[#D4AF37]/40 space-y-2 pt-1">
                      {msg.comments.map((c) => (
                        <div key={c.id} className="bg-gray-50 rounded-xl p-3 text-xs">
                          <div className="font-bold text-gray-800 mb-0.5">{c.authorName}</div>
                          <div className="text-gray-700 whitespace-pre-wrap">{c.body}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={msgCommentDrafts[msg.id] || ''}
                      onChange={(e) =>
                        setMsgCommentDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                      }
                      placeholder="Reply or ask a question..."
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addMessageComment(msg.id)}
                      className="px-3.5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-[#D4AF37] hover:text-[#111111] cursor-pointer"
                    >
                      Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Key Dates & Milestones */}
        {project.milestones.length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-[#fbfaf7] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#9A7D3A]" />
              <h2 className="text-base font-bold text-gray-900">Important Dates &amp; Milestones</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {project.milestones.map((ms) => (
                <div key={ms.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div>
                    <div className={`text-sm font-bold ${ms.completed ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                      {ms.title}
                    </div>
                    {ms.notes && <p className="text-xs text-gray-500 mt-0.5">{ms.notes}</p>}
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#fdf8eb] border border-[#D4AF37]/30 text-xs font-bold text-[#9A7D3A] shrink-0">
                    {ms.date}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Docs & Deal Team */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {project.docLinks.length > 0 && (
            <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-[#fbfaf7] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#9A7D3A]" />
                <h2 className="text-base font-bold text-gray-900">Shared Docs &amp; Links</h2>
              </div>
              <div className="divide-y divide-gray-100">
                {project.docLinks.map((doc) => (
                  <a
                    key={doc.id}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-gray-50"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-gray-900 truncate">{doc.title}</div>
                      {doc.notes && <div className="text-xs text-gray-500 truncate">{doc.notes}</div>}
                    </div>
                    <ExternalLink className="w-4 h-4 text-[#9A7D3A] shrink-0" />
                  </a>
                ))}
              </div>
            </section>
          )}

          {project.dealTeam.length > 0 && (
            <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-[#fbfaf7] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#9A7D3A]" />
                <h2 className="text-base font-bold text-gray-900">Your Deal Team</h2>
              </div>
              <div className="divide-y divide-gray-100">
                {project.dealTeam.map((c) => (
                  <div key={c.id} className="px-5 py-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7D3A]">
                      {c.role}
                    </div>
                    <div className="text-sm font-bold text-gray-900">
                      {c.name} {c.company ? `· ${c.company}` : ''}
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-gray-600 mt-1">
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="underline">
                          {c.phone}
                        </a>
                      )}
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="underline">
                          {c.email}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Interactive Home Tour Scorecard (Buyers) */}
        {project.homeTours && project.homeTours.length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-[#fbfaf7] flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">Your Home Tour Scorecard (Tap Stars to Rate)</h2>
              <span className="text-xs font-semibold text-gray-500">{project.homeTours.length} Homes</span>
            </div>
            <div className="divide-y divide-gray-100">
              {project.homeTours.map((t) => (
                <div key={t.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-gray-900">{t.address}</div>
                    <div className="text-xs text-gray-500">
                      {t.price || ''} {t.dateVisited ? `· Toured ${t.dateVisited}` : ''}
                    </div>
                    {t.notes && <p className="text-xs text-gray-600 mt-1">{t.notes}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={async () => {
                            const res = await fetch(`/api/portal/${token}`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'rate_home_tour',
                                tourId: t.id,
                                rating: star,
                              }),
                            });
                            const d = await res.json();
                            if (res.ok && d.project) setProject(d.project);
                          }}
                          className="p-0.5 cursor-pointer"
                          title={`Rate ${star} stars`}
                        >
                          <span className={`text-lg ${star <= t.rating ? 'text-[#D4AF37]' : 'text-gray-300'}`}>★</span>
                        </button>
                      ))}
                    </div>
                    <select
                      value={t.status}
                      onChange={async (e) => {
                        const res = await fetch(`/api/portal/${token}`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'rate_home_tour',
                            tourId: t.id,
                            status: e.target.value,
                          }),
                        });
                        const d = await res.json();
                        if (res.ok && d.project) setProject(d.project);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-bold bg-white"
                    >
                      <option value="Favorite">Favorite</option>
                      <option value="Maybe">Maybe</option>
                      <option value="Pass">Pass</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Weekly Seller Marketing Pulse */}
        {project.sellerPulses && project.sellerPulses.length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-[#fbfaf7]">
              <h2 className="text-base font-bold text-gray-900">Weekly Listing &amp; Marketing Updates</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {project.sellerPulses.map((sp) => (
                <div key={sp.id} className="px-5 py-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-900">{sp.weekOf}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                      {sp.showingsCount} Showings · {sp.onlineViews ?? 0} Views
                    </span>
                  </div>
                  {sp.feedbackSummary && <p className="text-xs text-gray-700"><strong>Buyer Feedback:</strong> {sp.feedbackSummary}</p>}
                  {sp.marketingActions && <p className="text-xs text-gray-700"><strong>Marketing Done:</strong> {sp.marketingActions}</p>}
                  {sp.nextSteps && <p className="text-xs text-gray-700"><strong>Next Steps:</strong> {sp.nextSteps}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* To-Do Detail & Comment Modal */}
      {selectedTodo && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedTodo(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#fbfaf7] border-b border-gray-100 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9A7D3A]">
                {selectedTodo.listTitle}
              </span>
              <button
                type="button"
                onClick={() => setSelectedTodo(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-start gap-3">
                {selectedTodo.item.clientCanCheck ? (
                  <button
                    type="button"
                    onClick={() => toggleTodo(selectedTodo.listId, selectedTodo.item.id)}
                    className="mt-0.5 text-gray-400 hover:text-emerald-600 cursor-pointer"
                  >
                    {selectedTodo.item.completed ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    ) : (
                      <Circle className="w-6 h-6" />
                    )}
                  </button>
                ) : selectedTodo.item.completed ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mt-0.5" />
                ) : (
                  <Circle className="w-6 h-6 text-gray-300 mt-0.5" />
                )}
                <div>
                  <h3 className="text-lg font-bold text-gray-900">{selectedTodo.item.title}</h3>
                  {selectedTodo.item.dueDate && (
                    <p className="text-xs font-semibold text-amber-800 mt-1">
                      Due {selectedTodo.item.dueDate}
                    </p>
                  )}
                </div>
              </div>

              {selectedTodo.item.notes && (
                <div className="bg-[#fbfaf7] border border-gray-200 rounded-xl p-4 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {selectedTodo.item.notes}
                </div>
              )}

              <div className="pt-2 border-t border-gray-100 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Discussion ({selectedTodo.item.comments.length})
                </h4>
                {selectedTodo.item.comments.length === 0 ? (
                  <p className="text-xs text-gray-400">No comments yet — ask a question below.</p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedTodo.item.comments.map((c) => (
                      <div
                        key={c.id}
                        className={`p-3 rounded-xl border text-xs ${
                          c.authorRole === 'client'
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-gray-900">{c.authorName}</span>
                          <span className="text-[10px] text-gray-400">
                            {new Date(c.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-gray-700 whitespace-pre-wrap">{c.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <form
              onSubmit={addTodoComment}
              className="p-4 border-t border-gray-100 bg-gray-50 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Write a comment or question..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
              />
              <button
                type="submit"
                disabled={posting || !commentBody.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

