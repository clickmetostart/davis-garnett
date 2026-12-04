"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Calculator, Copy, Check, ExternalLink } from 'lucide-react';

const CALCULATORS = [
  {
    title: 'Home Mortgage Calculator',
    href: '/tools/mortgage-calculator',
    audience: 'Residential Buyers',
    desc: 'Show a buyer their monthly principal, interest, taxes, insurance & HOA estimate right on a showing.',
  },
  {
    title: 'Seller Net Proceeds Calculator',
    href: '/tools/seller-net-proceeds',
    audience: 'Home Sellers',
    desc: 'Estimate what a seller actually walks away with after mortgage payoff, closing costs & commissions.',
  },
  {
    title: 'Commercial Cap Rate Calculator',
    href: '/tools/cap-rate-calculator',
    audience: 'Commercial Investors',
    desc: 'Quickly calculate Net Operating Income (NOI), cap rate, and property value for commercial deals.',
  },
  {
    title: 'Commercial Rent & NNN Calculator',
    href: '/tools/commercial-rent-calculator',
    audience: 'Commercial Leasing',
    desc: 'Calculate monthly base rent + NNN/CAM charges per square foot for retail, office & warehouse tenants.',
  },
  {
    title: '1031 Exchange Deadline Calculator',
    href: '/tools/1031-deadline-calculator',
    audience: 'Investors & Land',
    desc: 'Automatically compute the 45-day identification and 180-day closing deadlines from a closing date.',
  },
];

export default function AgentCalculatorsHub() {
  const [copiedHref, setCopiedHref] = useState<string | null>(null);

  const copyUrl = (href: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.davisgarnettsells.com';
    navigator.clipboard.writeText(`${origin}${href}`);
    setCopiedHref(href);
    setTimeout(() => setCopiedHref(null), 2000);
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
          Client-Ready Tools
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
          Real Estate Calculators
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Open any calculator during a client meeting or copy the link to text/email straight to a buyer, seller, or investor.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {CALCULATORS.map((calc) => (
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

            <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
              <Link
                href={calc.href}
                target="_blank"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors"
              >
                Open <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => copyUrl(calc.href)}
                className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer"
              >
                {copiedHref === calc.href ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Link
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

