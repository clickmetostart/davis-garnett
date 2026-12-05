'use client';

import React, { useEffect, useState } from 'react';
import {
  Save,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  Plus,
  Trash2,
  User,
  Link2,
  Home,
  Palette,
  RefreshCw,
} from 'lucide-react';

export default function ProfileSettingsPage() {
  const [user, setUser] = useState<any>(null);
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'info' | 'links' | 'featured' | 'style'>('info');
  const [toast, setToast] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [generatingBio, setGeneratingBio] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    Promise.all([
      fetch('/api/auth/me').then((r) => r.json()).catch(() => ({})),
      fetch('/api/listings').then((r) => r.json()).catch(() => []),
    ])
      .then(([meData, listData]) => {
        if (meData?.user) setUser(meData.user);
        if (Array.isArray(listData)) setListings(listData);
      })
      .finally(() => setLoading(false));
  }, []);

  const updateUser = (patch: Record<string, any>) => {
    setUser((prev: any) => ({ ...(prev || {}), ...patch }));
  };

  const handleSave = async () => {
    if (!user || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id, updates: user }),
      });
      if (res.ok) {
        const updated = await res.json();
        setUser((prev: any) => ({ ...prev, ...updated }));
        showToast('Profile & Linktree saved ✓');
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'Could not save profile');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (field: 'avatar' | 'logo' | 'coverImage', file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/upload/avatar', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) {
      updateUser({ [field]: data.url });
      await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user?.id, updates: { [field]: data.url } }),
      });
      showToast('Photo uploaded & saved ✓');
    } else {
      showToast('Photo upload failed');
    }
  };

  const handleGenerateBio = async () => {
    if (!user || generatingBio) return;
    setGeneratingBio(true);
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'agent_bio',
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
          role: user.role || 'REALTOR® · Advisor',
          city: user.city || 'Tampa',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.text) {
        updateUser({ bio: data.text });
        showToast('AI Bio drafted ✓');
      } else {
        showToast('Could not draft bio right now');
      }
    } finally {
      setGeneratingBio(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        <RefreshCw className="w-5 h-5 animate-spin text-[#D4AF37] mx-auto mb-2" />
        Loading your profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        Please sign in to manage your profile.
      </div>
    );
  }

  const slug = `${(user.firstName || 'advisor').toLowerCase()}-${(
    user.lastName || 'links'
  ).toLowerCase()}-links`;
  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/${slug}`
      : `https://www.davisgarnettsells.com/${slug}`;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-[#111111] text-[#D4AF37] text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
            Profile &amp; Linktree Card
          </h1>
          <p className="text-xs text-gray-500">
            Edit your public bio, direct contact buttons, featured listings, and shareable link.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard?.writeText(publicUrl).catch(() => {});
              setCopiedUrl(true);
              setTimeout(() => setCopiedUrl(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedUrl ? 'Copied' : 'Copy Link'}
          </button>
          <a
            href={`/${slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50"
          >
            Preview Card <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-gray-800 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* 4 Clean Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'info', label: '1. Photo & Info', icon: User },
          { id: 'links', label: '2. My Links', icon: Link2 },
          { id: 'featured', label: '3. Featured Homes & Reviews', icon: Home },
          { id: 'style', label: '4. Style & QR', icon: Palette },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#111111] text-[#D4AF37] border-[#111111]'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PHOTO & INFO */}
      {tab === 'info' && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-gray-100">
            {[
              { field: 'avatar' as const, label: 'Profile Photo' },
              { field: 'logo' as const, label: 'Brokerage / Team Logo' },
              { field: 'coverImage' as const, label: 'Cover Banner' },
            ].map((img) => (
              <div key={img.field} className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                <div className="text-xs font-bold text-gray-700">{img.label}</div>
                {user[img.field] && (
                  <img
                    src={user[img.field]}
                    alt={img.label}
                    className="h-20 w-full object-cover rounded-lg bg-white border border-gray-200"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUpload(img.field, f);
                  }}
                  className="block w-full text-xs text-gray-500"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">First Name</label>
              <input
                type="text"
                value={user.firstName || ''}
                onChange={(e) => updateUser({ firstName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Last Name</label>
              <input
                type="text"
                value={user.lastName || ''}
                onChange={(e) => updateUser({ lastName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Title / Tagline</label>
              <input
                type="text"
                value={user.title || ''}
                onChange={(e) => updateUser({ title: e.target.value })}
                placeholder="REALTOR® · Commercial & Residential Advisor"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Phone</label>
              <input
                type="tel"
                value={user.phone || ''}
                onChange={(e) => updateUser({ phone: e.target.value })}
                placeholder="727-808-3344"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Public Email</label>
              <input
                type="email"
                value={user.publicEmail || user.email || ''}
                onChange={(e) => updateUser({ publicEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Website</label>
              <input
                type="url"
                value={user.website || 'https://www.davisgarnettsells.com'}
                onChange={(e) => updateUser({ website: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-gray-600">About Me / Bio</label>
                <button
                  type="button"
                  disabled={generatingBio}
                  onClick={handleGenerateBio}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fdf8eb] text-[#9A7D3A] text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {generatingBio ? 'Writing...' : 'Write Bio with AI'}
                </button>
              </div>
              <textarea
                rows={4}
                value={user.bio || ''}
                onChange={(e) => updateUser({ bio: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CUSTOM LINKS */}
      {tab === 'links' && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-gray-900">Your Linktree Buttons</h2>
            <button
              type="button"
              onClick={() =>
                updateUser({
                  customLinks: [
                    ...(user.customLinks || []),
                    { label: 'New Link', url: 'https://www.davisgarnettsells.com' },
                  ],
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Button
            </button>
          </div>
          {(user.customLinks || []).length === 0 ? (
            <p className="text-xs text-gray-500">No custom buttons added yet.</p>
          ) : (
            <div className="space-y-2.5">
              {(user.customLinks || []).map((lnk: any, idx: number) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-gray-50 border border-gray-200"
                >
                  <input
                    type="text"
                    placeholder="Button Label"
                    value={lnk.label || ''}
                    onChange={(e) => {
                      const next = [...(user.customLinks || [])];
                      next[idx] = { ...next[idx], label: e.target.value };
                      updateUser({ customLinks: next });
                    }}
                    className="sm:w-1/3 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm"
                  />
                  <input
                    type="url"
                    placeholder="https://..."
                    value={lnk.url || ''}
                    onChange={(e) => {
                      const next = [...(user.customLinks || [])];
                      next[idx] = { ...next[idx], url: e.target.value };
                      updateUser({ customLinks: next });
                    }}
                    className="flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...(user.customLinks || [])];
                      next.splice(idx, 1);
                      updateUser({ customLinks: next });
                    }}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 self-end sm:self-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FEATURED LISTINGS & REVIEWS */}
      {tab === 'featured' && (
        <div className="space-y-5">
          <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-3">
            <h2 className="text-sm font-extrabold text-gray-900">
              Featured Listings on Your Linktree
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {listings.map((l) => {
                const selected = (user.featuredListings || []).includes(l.id);
                return (
                  <label
                    key={l.id}
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                      selected
                        ? 'bg-[#fdf8eb] border-[#D4AF37]'
                        : 'bg-white border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(e) => {
                        const cur = user.featuredListings || [];
                        updateUser({
                          featuredListings: e.target.checked
                            ? [...cur, l.id]
                            : cur.filter((id: string) => id !== l.id),
                        });
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-900 truncate">
                        {l.title || l.streetAddress}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {l.city || 'Tampa Bay'} &middot;{' '}
                        {l.price || l.askingPrice || l.askingRent || 'Unpriced'}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-gray-900">Client Reviews</h2>
              <button
                type="button"
                onClick={() =>
                  updateUser({
                    reviews: [
                      ...(user.reviews || []),
                      { author: 'Happy Client', rating: 5, text: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Review
              </button>
            </div>
            {(user.reviews || []).map((rev: any, idx: number) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-2"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Client Name"
                    value={rev.author || ''}
                    onChange={(e) => {
                      const next = [...(user.reviews || [])];
                      next[idx] = { ...next[idx], author: e.target.value };
                      updateUser({ reviews: next });
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...(user.reviews || [])];
                      next.splice(idx, 1);
                      updateUser({ reviews: next });
                    }}
                    className="text-rose-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  placeholder="Client quote..."
                  value={rev.text || ''}
                  onChange={(e) => {
                    const next = [...(user.reviews || [])];
                    next[idx] = { ...next[idx], text: e.target.value };
                    updateUser({ reviews: next });
                  }}
                  className="w-full px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: STYLE & QR CODE */}
      {tab === 'style' && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-gray-900">Card Accent Color</h2>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={user.themeColor || '#D4AF37'}
                onChange={(e) => updateUser({ themeColor: e.target.value })}
                className="w-12 h-10 rounded-lg border border-gray-200 cursor-pointer"
              />
              <span className="text-xs font-mono text-gray-600">
                {user.themeColor || '#D4AF37'}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Share your personal QR code on open house flyers, business cards, or right from your phone.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-[#0A1628] text-white text-center space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
              Scan to Connect
            </div>
            <div className="inline-block bg-white p-3 rounded-xl">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                  publicUrl
                )}`}
                alt="Linktree QR Code"
                className="w-36 h-36"
              />
            </div>
            <div className="text-[11px] text-white/75 truncate">{publicUrl}</div>
          </div>
        </div>
      )}
    </div>
  );
}
