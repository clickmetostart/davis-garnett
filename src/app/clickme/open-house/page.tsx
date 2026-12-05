"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  QrCode,
  Printer,
  Copy,
  Check,
  ExternalLink,
  Users,
  Tablet,
} from 'lucide-react';
import type { Listing } from '@/types/listings';

export default function OpenHouseKioskManager() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('tampa-bay-open-house');
  const [customTitle, setCustomTitle] = useState('');
  const [leads, setLeads] = useState<any[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/listings')
      .then((r) => r.json())
      .then((data) => {
        const arr = Array.isArray(data) ? data : [];
        setListings(arr);
        if (arr[0]?.slug) setSelectedSlug(arr[0].slug);
      })
      .catch(console.error);

    fetch('/api/leads')
      .then((r) => r.json())
      .then((d) => {
        const all = Array.isArray(d?.leads) ? d.leads : [];
        setLeads(
          all.filter(
            (l: any) =>
              l.source === 'Open House QR Sign-In' ||
              (Array.isArray(l.labels) && l.labels.includes('Open House'))
          )
        );
      })
      .catch(console.error);
  }, []);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.davisgarnettsells.com';
  const activeListing = listings.find((l) => l.slug === selectedSlug);
  const displayTitle = customTitle.trim() || activeListing?.title || 'Davis & Garnett Open House';
  const signInUrl = `${origin}/open-house/${encodeURIComponent(selectedSlug || 'open-house')}?title=${encodeURIComponent(displayTitle)}`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(signInUrl)}`;

  const copyLink = () => {
    navigator.clipboard.writeText(signInUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
            Trending Open House Tool
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Open House QR Sign-In Kiosk
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Print a luxury QR sign-in sheet for the kitchen counter or open iPad Mode — visitors go straight into your CRM with a branded thank-you email!
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#D4AF37] text-xs font-bold text-gray-800 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print QR Flyer
          </button>
          <Link
            href={`/open-house/${encodeURIComponent(selectedSlug || 'open-house')}?title=${encodeURIComponent(displayTitle)}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-bold transition-colors"
          >
            <Tablet className="w-4 h-4" /> Launch iPad Sign-In Mode <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Setup & Printable Flyer Card */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-5">
          <div className="space-y-3 print:hidden">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                1. Pick an Active Listing (or type a custom address below)
              </label>
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
              >
                {listings.map((l) => (
                  <option key={l.id} value={l.slug || String(l.id)}>
                    {l.title} ({l.streetAddress || l.city})
                  </option>
                ))}
                <option value="tampa-bay-open-house">Custom Address / General Open House</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Optional Custom Property Headline
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g., 2410 Bayshore Blvd — Sunday Open House 1–4 PM"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
          </div>

          {/* Printable Luxury Flyer Preview */}
          <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#0A1628] text-white print:bg-white print:text-black print:border-black p-8 text-center space-y-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#D4AF37] print:text-gray-700">
              Davis &amp; Garnett · Align Right Realty Carrollwood
            </div>
            <h2 className="text-2xl font-serif font-bold">Welcome to Our Open House</h2>
            <p className="text-sm text-white/80 print:text-gray-800 font-medium">{displayTitle}</p>
            <div className="inline-block bg-white p-3 rounded-2xl shadow-lg print:border print:border-gray-300">
              <img src={qrSrc} alt="Open House QR Code" className="w-48 h-48 mx-auto" />
            </div>
            <p className="text-xs text-white/75 print:text-gray-600 max-w-xs mx-auto">
              Point your phone camera at the QR code to sign in and get the property details &amp; pricing sheet sent right to your inbox.
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 print:hidden">
            <span className="text-xs text-gray-500 truncate">{signInUrl}</span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Live Open House Sign-In Feed */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4 print:hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#9A7D3A]" />
              <h2 className="text-base font-bold text-gray-900">Recent Open House Visitors</h2>
            </div>
            <Link href="/clickme/crm?view=team" className="text-xs font-bold text-[#9A7D3A] hover:underline">
              Open CRM →
            </Link>
          </div>

          {leads.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
              <QrCode className="w-9 h-9 text-gray-300 mx-auto mb-2" />
              No open house sign-ins yet. Visitors who scan the QR code or use iPad Mode appear here automatically!
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {leads.slice(0, 15).map((l) => {
                const cleanPhone = String(l.phone || '').replace(/[^+\d]/g, '');
                return (
                <div key={l.id} className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/clickme/crm/${l.id}`}
                      className="text-sm font-bold text-gray-900 hover:text-[#9A7D3A]"
                    >
                      {l.firstName} {l.lastName}
                    </Link>
                    <span className="text-[11px] text-gray-400">
                      {l.date ? new Date(l.date).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <div className="text-xs text-gray-600">
                    {l.phone} {l.email ? `· ${l.email}` : ''}
                  </div>
                  {l.notes && <div className="text-[11px] text-gray-500">{l.notes}</div>}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {cleanPhone && (
                      <>
                        <a
                          href={`tel:${cleanPhone}`}
                          className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-800 text-[11px] font-bold"
                        >
                          Call
                        </a>
                        <a
                          href={`sms:${cleanPhone}`}
                          className="px-2.5 py-1 rounded-md bg-gray-900 text-white text-[11px] font-bold"
                        >
                          Text
                        </a>
                      </>
                    )}
                    <Link
                      href={`/clickme/crm/${l.id}`}
                      className="px-2.5 py-1 rounded-md bg-[#fdf8eb] text-[#9A7D3A] text-[11px] font-bold"
                    >
                      Open CRM Profile &rarr;
                    </Link>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

