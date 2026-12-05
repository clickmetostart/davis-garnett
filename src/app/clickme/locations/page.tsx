'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  MapPin,
  Plus,
  Copy,
  Check,
  MessageSquareText,
  ExternalLink,
  Trash2,
  Star,
  RefreshCw,
  X,
} from 'lucide-react';

export default function OfficeLocationsHub() {
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: '',
    street: '',
    city: 'Tampa',
    state: 'FL',
    zip: '',
    phone: '',
    hours: 'Mon–Sun 8:00 AM – 7:00 PM',
    googleReviewUrl: '',
    googleMapsUrl: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/locations/google', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data.locations)) setLocations(data.locations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const res = await fetch('/api/locations/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({
        title: '',
        street: '',
        city: 'Tampa',
        state: 'FL',
        zip: '',
        phone: '',
        hours: 'Mon–Sun 8:00 AM – 7:00 PM',
        googleReviewUrl: '',
        googleMapsUrl: '',
      });
      loadLocations();
      showToast('Office saved ✓');
    } else {
      showToast('Could not save office');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this office location?')) return;
    const res = await fetch(`/api/locations/google?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      loadLocations();
      showToast('Office removed');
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
            Office &amp; Google Reviews Hub
          </h1>
          <p className="text-xs text-gray-500">
            Manage your Tampa Bay office details and share your Google Review link with clients in 1 tap.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-gray-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Office
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
          <RefreshCw className="w-5 h-5 animate-spin text-[#D4AF37] mx-auto mb-2" />
          Loading offices...
        </div>
      ) : (
        <div className="space-y-4">
          {locations.map((loc) => {
            const reviewLink =
              loc.googleReviewUrl || 'https://g.page/r/davisgarnettsells/review';
            const smsHref = `sms:?&body=${encodeURIComponent(
              `Thank you for working with Davis & Garnett Real Estate! If you have 30 seconds, we would love a quick Google review here: ${reviewLink}`
            )}`;
            return (
              <div
                key={loc.id}
                className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#9A7D3A]" />
                      <h2 className="text-base font-extrabold text-gray-900">{loc.title}</h2>
                      {loc.isPrimary && (
                        <span className="px-2 py-0.5 rounded-full bg-[#fdf8eb] border border-[#D4AF37]/40 text-[#9A7D3A] text-[10px] font-bold">
                          Primary Office
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600">
                      {[loc.street, loc.city, loc.state, loc.zip].filter(Boolean).join(', ')}
                      {loc.phone ? ` · ${loc.phone}` : ''}
                    </p>
                    {loc.hours && <p className="text-[11px] text-gray-400">{loc.hours}</p>}
                  </div>

                  {locations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDelete(loc.id)}
                      className="self-start p-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* 1-Tap Google Review & Directory Tools */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(reviewLink).catch(() => {});
                      setCopiedId(loc.id);
                      setTimeout(() => setCopiedId(null), 2000);
                    }}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fdf8eb] text-[#9A7D3A] border border-[#D4AF37]/40 text-xs font-bold cursor-pointer"
                  >
                    {copiedId === loc.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === loc.id ? 'Copied Review Link' : 'Copy Google Review Link'}
                  </button>

                  <a
                    href={smsHref}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" /> Text Review Link to Client
                  </a>

                  <a
                    href="https://business.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-500" /> Google Business Profile{' '}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleAdd}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Add Office Location</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Office Name"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <input
              type="text"
              placeholder="Street Address"
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="City"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <input
                type="text"
                placeholder="FL"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <input
                type="text"
                placeholder="Zip"
                value={form.zip}
                onChange={(e) => setForm({ ...form, zip: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <input
              type="tel"
              placeholder="Office Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <input
              type="url"
              placeholder="Google Review Link (https://g.page/r/...)"
              value={form.googleReviewUrl}
              onChange={(e) => setForm({ ...form, googleReviewUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold cursor-pointer"
            >
              Save Office
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
