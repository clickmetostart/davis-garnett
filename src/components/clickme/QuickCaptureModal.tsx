"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, CheckSquare, PhoneCall, UserPlus, Eye, Lock } from 'lucide-react';
import type { ProjectSummary } from '@/types/projects';

export default function QuickCaptureModal() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<'todo' | 'call' | 'lead'>('todo');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Quick To-Do state
  const [projectId, setProjectId] = useState('');
  const [todoTitle, setTodoTitle] = useState('');
  const [todoAssignee, setTodoAssignee] = useState<'mark' | 'rachael' | 'client'>('mark');
  const [todoDueDate, setTodoDueDate] = useState('');
  const [todoVisible, setTodoVisible] = useState(false);

  // Quick Call / Showing Note state
  const [callNote, setCallNote] = useState('');

  // Quick New Lead state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [leadNotes, setLeadNotes] = useState('');

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const custom = ev as CustomEvent<{ tab?: 'todo' | 'call' | 'lead'; projectId?: string }>;
      if (custom.detail?.tab) setTab(custom.detail.tab);
      if (custom.detail?.projectId) setProjectId(custom.detail.projectId);
      setFeedback('');
      setIsOpen(true);
    };
    window.addEventListener('clickme:open-quick-add', onOpen);
    return () => window.removeEventListener('clickme:open-quick-add', onOpen);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/projects')
      .then((r) => r.json())
      .then((d) => {
        const list: ProjectSummary[] = (d.projects || []).filter(
          (p: ProjectSummary) => p.status === 'active'
        );
        setProjects(list);
        if (!projectId && list[0]) setProjectId(list[0].id);
      })
      .catch(console.error);
  }, [isOpen, projectId]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');

    try {
      if (tab === 'todo') {
        if (!projectId || !todoTitle.trim()) {
          setFeedback('Pick a project and enter a to-do title.');
          setSaving(false);
          return;
        }
        const res = await fetch(`/api/projects/${projectId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_todo',
            title: todoTitle.trim(),
            assignee: todoAssignee,
            dueDate: todoDueDate || undefined,
            visibleToClient: todoVisible,
            clientCanCheck: todoVisible && todoAssignee === 'client',
          }),
        });
        if (!res.ok) throw new Error('Failed to add to-do');
        setTodoTitle('');
        setTodoDueDate('');
        setTodoVisible(false);
        setIsOpen(false);
        window.dispatchEvent(new Event('clickme:data-updated'));
        router.refresh();
      } else if (tab === 'call') {
        if (!projectId || !callNote.trim()) {
          setFeedback('Pick a project and type a quick call or showing note.');
          setSaving(false);
          return;
        }
        const res = await fetch(`/api/projects/${projectId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_call_log',
            note: callNote.trim(),
          }),
        });
        if (!res.ok) throw new Error('Failed to log note');
        setCallNote('');
        setIsOpen(false);
        window.dispatchEvent(new Event('clickme:data-updated'));
        router.refresh();
      } else {
        if (!firstName.trim() && !email.trim() && !phone.trim()) {
          setFeedback('Enter at least a name, phone, or email.');
          setSaving(false);
          return;
        }
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phone: phone.trim(),
            email: email.trim(),
            notes: leadNotes.trim(),
            isShared: true,
            source: 'Quick Capture',
          }),
        });
        if (!res.ok) throw new Error('Failed to add contact');
        setFirstName('');
        setLastName('');
        setPhone('');
        setEmail('');
        setLeadNotes('');
        setIsOpen(false);
        window.dispatchEvent(new Event('clickme:data-updated'));
        router.refresh();
      }
    } catch (err: any) {
      setFeedback(err?.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Quick Capture</h2>
            <p className="text-[11px] text-white/65">Log in 5 seconds from anywhere in the portal.</p>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1 p-2 bg-gray-50 border-b border-gray-100">
          {[
            { id: 'todo', label: 'Quick To-Do', icon: CheckSquare },
            { id: 'call', label: 'Call / Showing', icon: PhoneCall },
            { id: 'lead', label: 'New Contact', icon: UserPlus },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as any);
                  setFeedback('');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'bg-white text-gray-900 shadow-xs border border-gray-200'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {(tab === 'todo' || tab === 'call') && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Client Project
              </label>
              {projects.length === 0 ? (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  No active projects yet.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      router.push('/clickme/projects?new=1');
                    }}
                    className="underline font-bold"
                  >
                    Create your first project →
                  </button>
                </div>
              ) : (
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm bg-white"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.clientName})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {tab === 'todo' && (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  To-Do Title
                </label>
                <input
                  type="text"
                  value={todoTitle}
                  onChange={(e) => setTodoTitle(e.target.value)}
                  placeholder="e.g., Follow up with title officer on survey"
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Assign To
                  </label>
                  <select
                    value={todoAssignee}
                    onChange={(e) => setTodoAssignee(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white"
                  >
                    <option value="mark">Mark Davis</option>
                    <option value="rachael">Rachael Garnett</option>
                    <option value="client">Client</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={todoDueDate}
                    onChange={(e) => setTodoDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTodoVisible(!todoVisible)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                  todoVisible
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  {todoVisible ? <Eye className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  {todoVisible ? 'Client Can See This To-Do' : 'Team Only (Hidden From Client)'}
                </span>
                <span className="underline">{todoVisible ? 'Make Private' : 'Share'}</span>
              </button>
            </>
          )}

          {tab === 'call' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Call / Showing Note (Team Only)
              </label>
              <textarea
                rows={4}
                value={callNote}
                onChange={(e) => setCallNote(e.target.value)}
                placeholder="Spoke with client — loved the backyard dock, wants to submit offer at $1.25M..."
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                autoFocus
              />
            </div>
          )}

          {tab === 'lead' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First Name"
                  className="px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                  autoFocus
                />
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last Name"
                  className="px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone"
                  className="px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                />
              </div>
              <textarea
                rows={2}
                value={leadNotes}
                onChange={(e) => setLeadNotes(e.target.value)}
                placeholder="Quick note (looking in Carrollwood, commercial warehouse, etc.)"
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
              />
            </>
          )}

          {feedback && (
            <div className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {feedback}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || ((tab === 'todo' || tab === 'call') && projects.length === 0)}
              className="px-5 py-2.5 rounded-lg text-xs font-bold bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

