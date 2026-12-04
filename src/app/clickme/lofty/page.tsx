"use client";

import React, { useEffect, useState } from 'react';
import { RefreshCw, Key, Building2, CheckCircle2, Globe, Save } from 'lucide-react';

export default function LoftyIdxModulePage() {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [authStatus, setAuthStatus] = useState<string>('');
  const [scope, setScope] = useState<'office' | 'all'>('office');
  const [loftyListings, setLoftyListings] = useState<any[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [listingsError, setListingsError] = useState('');
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});

  // Optional Lofty IDX Map / Search Embed URL saved to settings
  const [idxMapUrl, setIdxMapUrl] = useState('');
  const [idxNotes, setIdxNotes] = useState('');
  const [savingIdx, setSavingIdx] = useState(false);
  const [idxSavedMsg, setIdxSavedMsg] = useState('');

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d?.loftyIdx?.mapUrl) setIdxMapUrl(d.loftyIdx.mapUrl);
        if (d?.loftyIdx?.notes) setIdxNotes(d.loftyIdx.notes);
      })
      .catch(console.error);
  }, []);

  const connectLofty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setAuthStatus('Connecting...');
    try {
      const res = await fetch('/api/lofty/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput.trim() }),
      });
      if (res.ok) {
        setAuthStatus('Connected! Token saved cleanly.');
        setApiKeyInput('');
      } else {
        const err = await res.json();
        setAuthStatus(err.error || 'Failed to connect.');
      }
    } catch {
      setAuthStatus('Connection error.');
    }
  };

  const pullLoftyListings = async () => {
    setLoadingListings(true);
    setListingsError('');
    try {
      const res = await fetch(`/api/lofty/listings?scope=${scope}`);
      const data = await res.json();
      if (!res.ok) {
        setListingsError(data.error || 'Could not pull Lofty listings yet.');
        setLoftyListings([]);
      } else {
        setLoftyListings(Array.isArray(data) ? data : []);
      }
    } catch {
      setListingsError('Failed to reach Lofty API.');
    } finally {
      setLoadingListings(false);
    }
  };

  const importIntoClickMe = async (item: any) => {
    const res = await fetch('/api/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...item,
        category: /commercial|retail|office|industrial|land/i.test(item.propertyType || '')
          ? 'Commercial'
          : 'Residential',
      }),
    });
    if (res.ok) {
      setImportedIds((prev) => ({ ...prev, [item.id]: true }));
    }
  };

  const saveIdxSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIdx(true);
    setIdxSavedMsg('');
    try {
      const current = await fetch('/api/settings').then((r) => r.json()).catch(() => ({}));
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...current,
          loftyIdx: {
            mapUrl: idxMapUrl.trim(),
            notes: idxNotes.trim(),
            updatedAt: new Date().toISOString(),
          },
        }),
      });
      if (res.ok) setIdxSavedMsg('Saved Lofty IDX settings.');
    } finally {
      setSavingIdx(false);
    }
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
          Optional MLS &amp; Map Bridge
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
          Lofty &amp; IDX Integration
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          All Lofty / IDX tools live isolated right here — pull office or MLS listings into ClickMe anytime, while keeping your in-house CRM, Projects &amp; Marketing Studio 100% independent.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Lofty API Connection */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Key className="w-5 h-5 text-[#9A7D3A]" />
            <h2 className="text-base font-bold text-gray-900">1. Lofty API Key / Token</h2>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Paste your Lofty API token to pull live Align Right Realty Carrollwood branch listings or MLS feed snapshots on demand.
          </p>
          <form onSubmit={connectLofty} className="space-y-3">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste Lofty API key or OAuth access token..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-emerald-700">{authStatus}</span>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors cursor-pointer"
              >
                Save Lofty Token
              </button>
            </div>
          </form>
        </div>

        {/* Card 2: Lofty IDX Map / Search Embed Config */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-gray-900">2. Lofty IDX Map &amp; Search Config</h2>
          </div>
          <form onSubmit={saveIdxSettings} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Lofty IDX Map / Search URL
              </label>
              <input
                type="url"
                value={idxMapUrl}
                onChange={(e) => setIdxMapUrl(e.target.value)}
                placeholder="https://idx.davisgarnettsells.com/..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                IDX Integration Notes
              </label>
              <textarea
                rows={2}
                value={idxNotes}
                onChange={(e) => setIdxNotes(e.target.value)}
                placeholder="Notes on MLS board approval, iframe embed, or sync schedule..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700">{idxSavedMsg}</span>
              <button
                type="submit"
                disabled={savingIdx}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingIdx ? 'Saving...' : 'Save IDX Settings'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Card 3: Pull & Import Lofty Listings */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-gray-900">3. Pull &amp; Import Lofty Listings</h2>
              <p className="text-xs text-gray-500">
                Fetch listings from Lofty and selectively import them into ClickMe In-House Listings.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold bg-white"
            >
              <option value="office">Align Right Office</option>
              <option value="all">All MLS Feed</option>
            </select>
            <button
              type="button"
              onClick={pullLoftyListings}
              disabled={loadingListings}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingListings ? 'animate-spin' : ''}`} />
              {loadingListings ? 'Pulling...' : 'Pull From Lofty'}
            </button>
          </div>
        </div>

        {listingsError && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
            {listingsError}
          </div>
        )}

        {loftyListings.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {loftyListings.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-gray-200 bg-gray-50 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-gray-900 truncate">{item.title}</div>
                  <div className="text-xs text-gray-500">
                    {[item.city, item.state].filter(Boolean).join(', ')} · {item.askingPrice}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={importedIds[item.id]}
                  onClick={() => importIntoClickMe(item)}
                  className="w-full py-2 rounded-lg text-xs font-bold bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] disabled:bg-emerald-600 disabled:text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {importedIds[item.id] ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Imported to Listings
                    </>
                  ) : (
                    'Import to ClickMe Listings'
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

