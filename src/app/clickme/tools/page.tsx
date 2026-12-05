"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calculator, Copy, Check, ExternalLink, Share2 } from 'lucide-react';

const CALCULATORS = [
  {
    title: 'Home Mortgage Calculator',
    href: '/tools/mortgage-calculator',
    audience: 'Buyers',
    supportsListingPrefill: true,
    desc: 'Show a buyer their monthly principal, interest, taxes, insurance & HOA estimate right on a showing.',
  },
  {
    title: 'Seller Net Proceeds Calculator',
    href: '/tools/seller-net-proceeds',
    audience: 'Sellers',
    supportsListingPrefill: false,
    desc: 'Estimate what a seller actually walks away with after mortgage payoff, closing costs & commissions.',
  },
  {
    title: 'Commercial Cap Rate Calculator',
    href: '/tools/cap-rate-calculator',
    audience: 'Investors',
    supportsListingPrefill: true,
    desc: 'Quickly calculate Net Operating Income (NOI), cap rate, and property value for commercial deals.',
  },
  {
    title: 'Commercial Rent & NNN Calculator',
    href: '/tools/commercial-rent-calculator',
    audience: 'Investors',
    supportsListingPrefill: false,
    desc: 'Calculate monthly base rent + NNN/CAM charges per square foot for retail, office & warehouse tenants.',
  },
  {
    title: '1031 Exchange Deadline Calculator',
    href: '/tools/1031-deadline-calculator',
    audience: 'Investors',
    supportsListingPrefill: false,
    desc: 'Automatically compute the 45-day identification and 180-day closing deadlines from a closing date.',
  },
];

export default function AgentCalculatorsHub() {
  const [copiedHref, setCopiedHref] = useState<string | null>(null);
  const [filter, setFilter] = useState<'All' | 'Buyers' | 'Sellers' | 'Investors'>('All');
  const [listings, setListings] = useState<any[]>([]);
  const [selectedListingId, setSelectedListingId] = useState('');

  useEffect(() => {
    fetch('/api/listings')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setListings(d);
      })
      .catch(() => {});
  }, []);

  const selectedListing = listings.find((l) => String(l.id) === selectedListingId) || null;

  const buildUrl = (calc: (typeof CALCULATORS)[number]) => {
    if (!calc.supportsListingPrefill || !selectedListing) return calc.href;
    const rawPrice = String(
      selectedListing.price || selectedListing.askingPrice || ''
    ).replace(/[^\d.]/g, '');
    const qs = new URLSearchParams();
    if (rawPrice) qs.set('price', rawPrice);
    if (selectedListing.title || selectedListing.streetAddress) {
      qs.set('from', selectedListing.title || selectedListing.streetAddress);
    }
    const query = qs.toString();
    return query ? `${calc.href}?${query}` : calc.href;
  };

  const getAbsoluteUrl = (pathWithQuery: string) => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://www.davisgarnettsells.com';
    return `${origin}${pathWithQuery}`;
  };

  const copyUrl = async (href: string, key: string) => {
    const full = getAbsoluteUrl(href);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(full);
      }
      setCopiedHref(key);
      setTimeout(() => setCopiedHref(null), 2000);
    } catch {
      window.prompt('Copy this calculator link:', full);
    }
  };

  const shareOrTextUrl = async (title: string, href: string) => {
    const full = getAbsoluteUrl(href);
    const text = `Here is the Davis & Garnett ${title} to run numbers anytime: ${full}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text, url: full });
        return;
      } catch {
        // user cancelled or unsupported -> fallback to sms
      }
    }
    window.location.href = `sms:?&body=${encodeURIComponent(text)}`;
  };

  const visibleCalcs = CALCULATORS.filter(
    (c) => filter === 'All' || c.audience === filter
  );

  return (
    <div className="p-4 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
            Client-Ready Tools
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Real Estate Calculators
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Run numbers during a showing or tap Text / Share to send a pre-filled link straight to your client&apos;s phone.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          {listings.length > 0 && (
            <select
              value={selectedListingId}
              onChange={(e) => setSelectedListingId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 max-w-xs"
            >
              <option value="">Pre-fill price from a listing (optional)</option>
              {listings.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.title || l.streetAddress} ({l.price || l.askingPrice || 'Unpriced'})
                </option>
              ))}
            </select>
          )}
          <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1 text-xs font-bold">
            {(['All', 'Buyers', 'Sellers', 'Investors'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  filter === f ? 'bg-[#111111] text-[#D4AF37]' : 'text-gray-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleCalcs.map((calc) => {
          const targetUrl = buildUrl(calc);
          return (
            <div
              key={calc.href}
              className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col justify-between gap-4 hover:border-[#D4AF37] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf8eb] text-[#9A7D3A] flex items-center justify-center">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-bold uppercase">
                    {calc.audience}
                  </span>
                </div>
                <h2 className="text-base font-extrabold text-gray-900 mb-1">{calc.title}</h2>
                <p className="text-xs text-gray-600 leading-relaxed">{calc.desc}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
                <Link
                  href={targetUrl}
                  target="_blank"
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors"
                >
                  Open <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => shareOrTextUrl(calc.title, targetUrl)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#fdf8eb] text-[#9A7D3A] border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" /> Text / Share
                </button>
                <button
                  type="button"
                  onClick={() => copyUrl(targetUrl, calc.href)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer"
                >
                  {copiedHref === calc.href ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
