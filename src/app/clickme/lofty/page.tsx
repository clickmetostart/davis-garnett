"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  RefreshCw,
  Key,
  Building2,
  CheckCircle2,
  Globe,
  Save,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';

export default function LoftyIdxModulePage() {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [authStatus, setAuthStatus] = useState<string>('');
  const [connected, setConnected] = useState(false);
  const [tokenSavedAt, setTokenSavedAt] = useState<number | null>(null);

  const [scope, setScope] = useState<'office' | 'all'>('office');
  const [loftyListings, setLoftyListings] = useState<any[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [listingsError, setListingsError] = useState('');
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});

  const [idxMapUrl, setIdxMapUrl] = useState('');
  const [idxNotes, setIdxNotes] = useState('');
  const [savingIdx, setSavingIdx] = useState(false);
  const [idxSavedMsg, setIdxSavedMsg] = useState('');

  const refreshStatus = async () => {
    try {
      const res = await fetch('/api/lofty/status');
      if (res.ok) {
        const d = await res.json();
        setConnected(Boolean(d.connected));
        setTokenSavedAt(d.tokenSavedAt || null);
        if (d.idxMapUrl) setIdxMapUrl(d.idxMapUrl);
        if (d.idxNotes) setIdxNotes(d.idxNotes);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    refreshStatus();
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
        const d = await res.json().catch(() => ({}));
        setAuthStatus(
          d.verified
            ? 'Connected & verified with Lofty!'
            : 'Saved API key! (Test connection below once Lofty key is active.)'
        );
        setApiKeyInput('');
        refreshStatus();
      } else {
        const err = await res.json().catch(() => ({}));
        setAuthStatus(`Error: ${err.error || 'Failed to connect.'}`);
      }
    } catch {
      setAuthStatus('Error: Connection failed.');
    }
  };

  const testLoftyConnection = async () => {
    setAuthStatus('Testing Lofty API connection...');
    try {
      const res = await fetch('/api/lofty/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test' }),
      });
      const d = await res.json().catch(() => ({}));
      setAuthStatus(
        res.ok ? d.message || 'Verified!' : `Error: ${d.error || d.message || 'Test failed.'}`
      );
    } catch {
      setAuthStatus('Error: Could not test Lofty.');
    }
  };

  const disconnectLofty = async () => {
    await fetch('/api/lofty/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'disconnect' }),
    });
    setAuthStatus('');
    setLoftyListings([]);
    refreshStatus();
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
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loftyIdx: {
            mapUrl: idxMapUrl.trim(),
            notes: idxNotes.trim(),
            updatedAt: new Date().toISOString(),
          },
        }),
      });
      if (res.ok) setIdxSavedMsg('Saved Lofty IDX settings ✓');
      else setIdxSavedMsg('Error: Could not save IDX settings.');
    } finally {
      setSavingIdx(false);
    }
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
            Dedicated Lofty &amp; MLS Bridge
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Lofty &amp; IDX Integration
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Connect your Lofty account to pull Align Right &amp; MLS listings straight into your website inventory in one tap.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/search-mls"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#D4AF37] text-xs font-bold text-gray-800"
          >
            Public MLS Search <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/properties"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#D4AF37] text-xs font-bold text-gray-800"
          >
            Portfolio Hub <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Connection Status Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          connected
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-[#fdf8eb] border-[#D4AF37]/50 text-amber-950'
        }`}
      >
        <div className="flex items-center gap-3">
          {connected ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#9A7D3A] shrink-0" />
          )}
          <div>
            <div className="text-sm font-bold">
              {connected ? 'Lofty API Key Connected' : 'Lofty Ready to Connect'}
            </div>
            <div className="text-xs opacity-80">
              {connected && tokenSavedAt
                ? `Saved on ${new Date(tokenSavedAt).toLocaleString()}. Ready to pull office or MLS listings below.`
                : 'Paste your Lofty API key below whenever you want to pull Align Right & MLS listings.'}
            </div>
          </div>
        </div>
        {connected && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={testLoftyConnection}
              className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 cursor-pointer"
            >
              Test Connection
            </button>
            <button
              type="button"
              onClick={disconnectLofty}
              className="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 cursor-pointer"
            >
              Disconnect
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
                  <div className="text-[11px] text-gray-400 mt-1">
                    {item.propertyType} · {item.listingOfficeName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => importIntoClickMe(item)}
                  disabled={importedIds[item.id]}
                  className="w-full py-2 rounded-lg bg-[#111111] text-white text-xs font-bold disabled:bg-emerald-600 cursor-pointer"
                >
                  {importedIds[item.id] ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Imported to ClickMe
                    </span>
                  ) : (
                    'Import into In-House Listings'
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
