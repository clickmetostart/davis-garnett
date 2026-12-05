'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Copy,
  Check,
  Trash2,
  Shield,
  RefreshCw,
  X,
} from 'lucide-react';

const PLAIN_ROLES = ['System Admin', 'Advisor', 'Assistant'];

export default function TeamManagementPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Invite modal
  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: 'Advisor',
  });
  const [inviting, setInviting] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{
    email: string;
    tempPassword: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Edit modal
  const [editingUser, setEditingUser] = useState<any>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data.users)) setUsers(data.users);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.email.trim() || inviting) return;
    setInviting(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inviteForm),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCreatedCreds({
          email: data.email,
          tempPassword: data.tempPassword,
        });
        setInviteForm({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          role: 'Advisor',
        });
        loadUsers();
        showToast('Team member invited & emailed ✓');
      } else {
        showToast(data.error || 'Could not invite team member');
      }
    } finally {
      setInviting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingUser.id,
          updates: {
            firstName: editingUser.firstName,
            lastName: editingUser.lastName,
            phone: editingUser.phone,
            role: editingUser.role,
            status: editingUser.status,
            ...(editingUser.newPassword
              ? { password: editingUser.newPassword }
              : {}),
          },
        }),
      });
      if (res.ok) {
        setEditingUser(null);
        loadUsers();
        showToast('Member updated ✓');
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'Could not update member');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemove = async (u: any) => {
    if (!confirm(`Remove ${u.firstName || u.email} from portal access?`)) return;
    const res = await fetch(`/api/users?id=${encodeURIComponent(u.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      loadUsers();
      showToast('Member removed');
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || 'Cannot remove user');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-[#111111] text-[#D4AF37] text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
            Team &amp; Portal Logins
          </h1>
          <p className="text-xs text-gray-500">
            Invite advisors or assistants, update passwords, or pause portal access anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreatedCreds(null);
            setShowInvite(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-gray-800 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> Invite Team Member
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
          <RefreshCw className="w-5 h-5 animate-spin text-[#D4AF37] mx-auto mb-2" />
          Loading team...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {users.map((u) => {
            const isSuspended = u.status === 'Suspended';
            return (
              <div
                key={u.id}
                className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-extrabold text-gray-900 truncate">
                        {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                      </h2>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isSuspended
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                          }`}
                      >
                        {u.status || 'Active'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{u.email}</p>
                    {u.phone && <p className="text-xs text-gray-600 mt-0.5">{u.phone}</p>}
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-[11px] font-bold shrink-0">
                    <Shield className="w-3 h-3 text-[#9A7D3A]" /> {u.role || 'Advisor'}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setEditingUser({ ...u, newPassword: '' })}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    Edit / Password
                  </button>
                  {u.role !== 'Super Admin' && (
                    <button
                      type="button"
                      onClick={() => handleRemove(u)}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* INVITE MODAL */}
      {showInvite && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setShowInvite(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Invite Team Member</h3>
              <button type="button" onClick={() => setShowInvite(false)} className="text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdCreds ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                  <div className="font-bold text-emerald-900">Invite Sent &amp; Account Created!</div>
                  <div>Email: <strong>{createdCreds.email}</strong></div>
                  <div>Temporary Password: <strong>{createdCreds.tempPassword}</strong></div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(
                      `Portal Login: ${window.location.origin}/login\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.tempPassword}`
                    );
                    setCopiedCreds(true);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedCreds ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedCreds ? 'Copied Login Details!' : 'Copy Login Details to Text/Share'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleInvite} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="First Name"
                    value={inviteForm.firstName}
                    onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Last Name"
                    value={inviteForm.lastName}
                    onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                </div>
                <input
                  type="email"
                  required
                  placeholder="Email address"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                />
                <input
                  type="tel"
                  placeholder="Phone (optional)"
                  value={inviteForm.phone}
                  onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                />
                <select
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                >
                  {PLAIN_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={inviting}
                  className="w-full py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold cursor-pointer"
                >
                  {inviting ? 'Sending Invite...' : 'Create Login & Send Welcome Email'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setEditingUser(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Edit Team Member</h3>
              <button type="button" onClick={() => setEditingUser(null)} className="text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={editingUser.firstName || ''}
                onChange={(e) => setEditingUser({ ...editingUser, firstName: e.target.value })}
                placeholder="First Name"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <input
                type="text"
                value={editingUser.lastName || ''}
                onChange={(e) => setEditingUser({ ...editingUser, lastName: e.target.value })}
                placeholder="Last Name"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <input
              type="tel"
              value={editingUser.phone || ''}
              onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
              placeholder="Phone"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={editingUser.role || 'Advisor'}
                onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
              >
                {PLAIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <select
                value={editingUser.status || 'Active'}
                onChange={(e) => setEditingUser({ ...editingUser, status: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
              >
                <option value="Active">Active</option>
                <option value="Suspended">Suspended (Blocked)</option>
              </select>
            </div>
            <input
              type="password"
              value={editingUser.newPassword || ''}
              onChange={(e) => setEditingUser({ ...editingUser, newPassword: e.target.value })}
              placeholder="New password (leave blank to keep current)"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <button
              type="submit"
              disabled={savingEdit}
              className="w-full py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold cursor-pointer"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
