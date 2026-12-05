"use client";

import React, { useState } from 'react';
import {
  X,
  Search,
  Link as LinkIcon,
  FileText,
  RefreshCw,
  Check,
  ExternalLink,
  AlertCircle,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { serializeListingImages, slugifyListing } from '@/lib/listingImages';

type ImportTab = 'scan' | 'url' | 'text';

interface ExtractedListing {
  mlsId?: string;
  category?: 'Residential' | 'Commercial' | 'Land';
  title?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  zip?: string;
  county?: string;
  askingPrice?: string;
  askingRent?: string;
  bedrooms?: string;
  bathrooms?: string;
  sqFt?: string;
  buildingSizeSqFt?: string;
  availableSpaceSqFt?: string;
  lotSize?: string;
  yearBuilt?: string;
  hoaFee?: string;
  zoning?: string;
  capRate?: string;
  noi?: string;
  leaseType?: string;
  propertyType?: string;
  transactionType?: string;
  highlights?: string[];
  propertyDescription?: string;
  locationDescription?: string;
  sourcePlatform?: string;
  sourceUrl?: string;
  photos?: string[];
  alreadyInPortal?: boolean;
  existingListingId?: string;
}

export default function ListingImporterModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ImportTab>('scan');

  // Tab 1: Scan MLS / Agent Listings
  const [agentPreset, setAgentPreset] = useState<'both' | 'mark' | 'rachael' | 'custom'>('both');
  const [customAgentQuery, setCustomAgentQuery] = useState('');
  const [mlsLookupId, setMlsLookupId] = useState('');
  const [addressHint, setAddressHint] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanResults, setScanResults] = useState<ExtractedListing[]>([]);
  const [alreadyExistsInfo, setAlreadyExistsInfo] = useState<{
    id: string;
    title: string;
    mlsId?: string;
  } | null>(null);
  const [scanSearched, setScanSearched] = useState(false);

  // Tab 2: Paste URL
  const [manualUrl, setManualUrl] = useState('');
  const [importingUrl, setImportingUrl] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [urlBlocked, setUrlBlocked] = useState(false);

  // Tab 3: Paste MLS Sheet / Text
  const [rawText, setRawText] = useState('');
  const [textSourceUrl, setTextSourceUrl] = useState('');
  const [parsingText, setParsingText] = useState(false);
  const [textError, setTextError] = useState('');

  // Shared preview & draft creation
  const [previewItem, setPreviewItem] = useState<ExtractedListing | null>(null);
  const [creatingDraftKey, setCreatingDraftKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const buildAgentQuery = () => {
    if (agentPreset === 'mark') return '"Mark Davis" "Align Right Realty" Tampa Bay Florida';
    if (agentPreset === 'rachael') return '"Rachael Garnett" "Align Right Realty" Tampa Bay Florida';
    if (agentPreset === 'custom' && customAgentQuery.trim()) return customAgentQuery.trim();
    return '"Mark Davis" OR "Rachael Garnett" "Align Right Realty" Tampa Bay Florida';
  };

  const handleAgentScan = async () => {
    setScanning(true);
    setScanError('');
    setAlreadyExistsInfo(null);
    setScanSearched(true);
    try {
      const res = await fetch('/api/listings/scan-mls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'agent_scan', agentQuery: buildAgentQuery() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScanError(data.error || 'Unable to scan MLS syndication right now.');
        setScanResults([]);
      } else {
        setScanResults(Array.isArray(data.candidates) ? data.candidates : []);
      }
    } catch {
      setScanError('Network error while scanning MLS syndication.');
    } finally {
      setScanning(false);
    }
  };

  const handleMlsLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mlsLookupId.trim()) return;
    setScanning(true);
    setScanError('');
    setAlreadyExistsInfo(null);
    setScanSearched(true);
    try {
      const res = await fetch('/api/listings/scan-mls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'mls_lookup',
          mlsId: mlsLookupId.trim(),
          addressHint: addressHint.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScanError(data.error || 'Unable to look up that MLS number right now.');
        setScanResults([]);
      } else if (data.alreadyExists) {
        setAlreadyExistsInfo(data.alreadyExists);
        setScanResults([]);
      } else {
        setScanResults(Array.isArray(data.candidates) ? data.candidates : []);
      }
    } catch {
      setScanError('Network error while looking up MLS number.');
    } finally {
      setScanning(false);
    }
  };

  const handleUrlImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUrl.trim()) return;
    setImportingUrl(true);
    setUrlError('');
    setUrlBlocked(false);
    setPreviewItem(null);
    try {
      const res = await fetch('/api/listings/import-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: manualUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.extracted) {
        setUrlBlocked(Boolean(data.blockedBySite));
        setUrlError(data.error || 'Unable to read facts from that URL.');
      } else {
        setPreviewItem(data.extracted);
      }
    } catch {
      setUrlError('Network error while reading that URL.');
    } finally {
      setImportingUrl(false);
    }
  };

  const handleParseText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    setParsingText(true);
    setTextError('');
    setPreviewItem(null);
    try {
      const res = await fetch('/api/listings/import-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawText.trim(),
          url: textSourceUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.extracted) {
        setTextError(data.error || 'Unable to extract listing fields from text.');
      } else {
        setPreviewItem(data.extracted);
      }
    } catch {
      setTextError('Network error while extracting listing fields.');
    } finally {
      setParsingText(false);
    }
  };

  const handleCreateDraftAndEdit = async (item: ExtractedListing, key: string) => {
    setCreatingDraftKey(key);
    try {
      const photoList = (item.photos || []).map((url, idx) => ({
        id: `img-import-${Date.now()}-${idx}`,
        url,
        isHero: idx === 0,
        sortOrder: idx + 1,
      }));
      const title = item.title || item.streetAddress || `MLS ${item.mlsId || 'Listing'}`;
      const payload = {
        category: item.category || 'Residential',
        status: 'Draft',
        featured: false,
        title,
        slug: slugifyListing(item.streetAddress || title),
        mlsId: item.mlsId || undefined,
        propertyType: item.propertyType || '',
        transactionType: item.transactionType || 'For Sale',
        streetAddress: item.streetAddress || '',
        city: item.city || '',
        state: item.state || 'FL',
        zip: item.zip || '',
        county: item.county || '',
        askingPrice: item.askingPrice || '',
        askingRent: item.askingRent || '',
        bedrooms: item.bedrooms || '',
        bathrooms: item.bathrooms || '',
        sqFt: item.sqFt || '',
        buildingSizeSqFt: item.buildingSizeSqFt || '',
        availableSpaceSqFt: item.availableSpaceSqFt || '',
        lotSize: item.lotSize || '',
        yearBuilt: item.yearBuilt || '',
        hoaFee: item.hoaFee || '',
        zoning: item.zoning || '',
        capRate: item.capRate || '',
        noi: item.noi || '',
        leaseType: item.leaseType || '',
        highlights: Array.isArray(item.highlights)
          ? [...item.highlights.slice(0, 6), '', '', '', '', '', ''].slice(0, 6)
          : ['', '', '', '', '', ''],
        propertyDescription: item.propertyDescription || '',
        locationDescription: item.locationDescription || '',
        sourcePlatform: item.sourcePlatform || 'MLS / URL Import',
        sourceUrl: item.sourceUrl || '',
        images: serializeListingImages(photoList),
        showEmail: true,
        showPhone: true,
        primaryContact: 'Mark',
      };

      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data?.listing?.id) {
        onClose();
        router.push(`/clickme/listings/edit/${data.listing.id}`);
      } else {
        alert(data?.error || 'Could not create draft listing.');
      }
    } catch {
      alert('Network error creating draft listing.');
    } finally {
      setCreatingDraftKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#111111] text-white px-6 py-4 flex justify-between items-center shrink-0">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] block">
              Lofty-Independent Listing Importer
            </span>
            <h2 className="text-xl font-bold">Scan MLS #, Paste URL, or Paste MLS Sheet</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/70 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Clear Tabs */}
        <div className="px-6 pt-4 bg-gray-50 border-b border-gray-200 flex flex-wrap gap-2 shrink-0">
          {[
            { id: 'scan' as const, label: '1. Scan MLS / Agent Listings', icon: Search },
            { id: 'url' as const, label: '2. Paste Listing URL', icon: LinkIcon },
            { id: 'text' as const, label: '3. Paste MLS Sheet / Text', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setPreviewItem(null);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-extrabold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#111111] border-[#D4AF37]'
                    : 'text-gray-500 border-transparent hover:text-gray-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#9A7D3A]" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-gray-50">
          {activeTab === 'scan' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Left: Agent Scan */}
                <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">
                      Scan Public MLS Syndication by Advisor
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Checks Realtor.com, Redfin, Zillow, LoopNet &amp; Align Right for your newest listings.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'both' as const, label: 'Mark & Rachael' },
                      { id: 'mark' as const, label: 'Mark Davis' },
                      { id: 'rachael' as const, label: 'Rachael Garnett' },
                      { id: 'custom' as const, label: 'Custom Search' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAgentPreset(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          agentPreset === opt.id
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-[#D4AF37]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {agentPreset === 'custom' && (
                    <input
                      type="text"
                      value={customAgentQuery}
                      onChange={(e) => setCustomAgentQuery(e.target.value)}
                      placeholder="Agent name, brokerage, or city..."
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                    />
                  )}
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={handleAgentScan}
                    className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white font-extrabold text-xs inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                    {scanning ? 'Scanning Public MLS...' : 'Scan Public MLS Syndication'}
                  </button>
                </div>

                {/* Right: Direct MLS # Lookup */}
                <form
                  onSubmit={handleMlsLookup}
                  className="bg-white rounded-xl border border-gray-200 p-5 space-y-3"
                >
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">Look Up Exact MLS #</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Checks your ClickMe inventory first, then searches public Stellar MLS syndication.
                    </p>
                  </div>
                  <input
                    type="text"
                    required
                    value={mlsLookupId}
                    onChange={(e) => setMlsLookupId(e.target.value)}
                    placeholder="MLS # (e.g. V4951050 or TB8341234)"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={addressHint}
                    onChange={(e) => setAddressHint(e.target.value)}
                    placeholder="Optional street or city hint (helps narrow matches)"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={scanning || !mlsLookupId.trim()}
                    className="w-full py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Look Up MLS #
                  </button>
                </form>
              </div>

              <div className="px-4 py-2.5 rounded-xl bg-[#fdf8eb] border border-[#D4AF37]/40 text-[11px] text-[#7A6128]">
                Works independently of Lofty by scanning public MLS syndication. If a brand-new MLS listing isn&apos;t indexed on public sites yet, switch to <strong>Paste MLS Sheet / Text</strong> to import it in 2 seconds.
              </div>

              {scanError && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div className="space-y-1.5">
                    <div>{scanError}</div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('text')}
                      className="text-xs font-extrabold underline cursor-pointer"
                    >
                      Switch to Paste MLS Sheet / Text →
                    </button>
                  </div>
                </div>
              )}

              {alreadyExistsInfo && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-emerald-900">
                      Already in Your Portal Inventory!
                    </div>
                    <div className="text-xs text-emerald-700">
                      {alreadyExistsInfo.title}{' '}
                      {alreadyExistsInfo.mlsId ? `(MLS# ${alreadyExistsInfo.mlsId})` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push(`/clickme/listings/edit/${alreadyExistsInfo.id}`);
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Open in Editor →
                  </button>
                </div>
              )}

              {scanResults.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                    Verified Listings Found ({scanResults.length})
                  </h4>
                  {scanResults.map((item, idx) => (
                    <div
                      key={`${item.mlsId || item.streetAddress}-${idx}`}
                      className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-800">
                            {item.category || 'Residential'}
                          </span>
                          {item.mlsId && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#fdf8eb] text-[#9A7D3A] border border-[#D4AF37]/40">
                              MLS# {item.mlsId}
                            </span>
                          )}
                          {item.sourcePlatform && (
                            <span className="text-[11px] font-semibold text-gray-500">
                              via {item.sourcePlatform}
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-gray-900 text-sm truncate">
                          {item.title || item.streetAddress}
                        </div>
                        <div className="text-xs text-gray-500">
                          {[item.streetAddress, item.city, item.state, item.zip]
                            .filter(Boolean)
                            .join(', ')}{' '}
                          {item.askingPrice || item.askingRent
                            ? `· ${item.askingPrice || item.askingRent}`
                            : ''}
                          {item.bedrooms ? ` · ${item.bedrooms} bd` : ''}
                          {item.bathrooms ? ` · ${item.bathrooms} ba` : ''}
                          {item.sqFt ? ` · ${item.sqFt} sq ft` : ''}
                        </div>
                        {item.sourceUrl && (
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                          >
                            View Source <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="shrink-0">
                        {item.alreadyInPortal && item.existingListingId ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              router.push(`/clickme/listings/edit/${item.existingListingId}`);
                            }}
                            className="px-4 py-2 rounded-lg bg-emerald-100 text-emerald-900 hover:bg-emerald-200 text-xs font-bold cursor-pointer"
                          >
                            Already in Portal → Edit
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={creatingDraftKey === `scan-${idx}`}
                            onClick={() => handleCreateDraftAndEdit(item, `scan-${idx}`)}
                            className="px-4 py-2 rounded-lg bg-[#111111] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {creatingDraftKey === `scan-${idx}`
                              ? 'Creating Draft...'
                              : 'Create Draft & Edit'}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {scanSearched && !scanning && !scanError && !alreadyExistsInfo && scanResults.length === 0 && (
                <div className="bg-white rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500 space-y-2">
                  <p>No newly syndicated listings matched that exact query yet.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('text')}
                    className="font-bold text-[#9A7D3A] underline cursor-pointer"
                  >
                    Paste the MLS sheet or URL instead →
                  </button>
                </div>
              )}
            </>
          )}

          {activeTab === 'url' && (
            <form onSubmit={handleUrlImport} className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">Paste Any Listing URL</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Paste a link from Realtor.com, Redfin, LoopNet, Crexi, Align Right, or any property page to pull verified facts into a draft.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  required
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="https://www.realtor.com/realestateandhomes-detail/..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs"
                />
                <button
                  type="submit"
                  disabled={importingUrl || !manualUrl.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  {importingUrl ? 'Reading Link...' : 'Pull Listing Facts'}
                </button>
              </div>
              {urlError && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <div>{urlError}</div>
                  {urlBlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setTextSourceUrl(manualUrl);
                        setActiveTab('text');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#111111] text-[#D4AF37] text-xs font-bold cursor-pointer"
                    >
                      Open Paste MLS Sheet / Text Tab →
                    </button>
                  )}
                </div>
              )}
            </form>
          )}

          {activeTab === 'text' && (
            <form onSubmit={handleParseText} className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  Paste Stellar MLS Sheet, LoopNet Summary, or Seller Notes
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  100% reliable even when listing sites block bots. AI extracts ONLY the facts you paste (zero made-up info).
                </p>
              </div>
              <textarea
                rows={7}
                required
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste MLS public remarks, address, price, beds/baths, sqft, HOA, zoning, or LoopNet summary here..."
                className="w-full p-3.5 rounded-xl border border-gray-300 text-xs leading-relaxed"
              />
              <input
                type="url"
                value={textSourceUrl}
                onChange={(e) => setTextSourceUrl(e.target.value)}
                placeholder="Optional: Reference URL (for your records)"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs"
              />
              <button
                type="submit"
                disabled={parsingText || rawText.trim().length < 20}
                className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {parsingText ? 'Extracting Verified Facts...' : 'Extract Facts & Preview Draft'}
              </button>
              {textError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {textError}
                </div>
              )}
            </form>
          )}

          {/* Shared Preview Card for Tab 2 & Tab 3 */}
          {previewItem && (
            <div className="bg-white rounded-xl border-2 border-[#D4AF37] p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">
                    <Check className="w-3 h-3" /> Facts Extracted
                  </span>
                  {previewItem.mlsId && (
                    <span className="px-2.5 py-1 rounded-full bg-[#fdf8eb] text-[#9A7D3A] text-[10px] font-mono font-bold">
                      MLS# {previewItem.mlsId}
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-gray-500">
                  {previewItem.category || 'Residential'} · {previewItem.transactionType || 'For Sale'}
                </span>
              </div>

              <div>
                <h4 className="text-lg font-bold text-gray-900">
                  {previewItem.title || previewItem.streetAddress || 'Imported Listing'}
                </h4>
                <p className="text-xs text-gray-600 mt-0.5">
                  {[previewItem.streetAddress, previewItem.city, previewItem.state, previewItem.zip]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-gray-50 p-3 rounded-xl">
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase">Price / Rent</span>
                  <span className="font-bold text-emerald-700">
                    {previewItem.askingPrice || previewItem.askingRent || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase">Beds / Baths</span>
                  <span className="font-bold">
                    {previewItem.bedrooms || '—'} / {previewItem.bathrooms || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase">Sq Ft</span>
                  <span className="font-bold">
                    {previewItem.sqFt || previewItem.buildingSizeSqFt || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase">Photos Found</span>
                  <span className="font-bold">{previewItem.photos?.length || 0}</span>
                </div>
              </div>

              {previewItem.propertyDescription && (
                <p className="text-xs text-gray-700 leading-relaxed line-clamp-3">
                  {previewItem.propertyDescription}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={creatingDraftKey === 'preview'}
                  onClick={() => handleCreateDraftAndEdit(previewItem, 'preview')}
                  className="px-5 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  {creatingDraftKey === 'preview' ? 'Creating Draft...' : 'Create Draft & Edit'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
