"use client";

import React, { useState, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';

function OpenHouseVisitorForm() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const titleFromQuery = searchParams.get('title');
  const propertyTitle =
    titleFromQuery ||
    (params?.slug || 'Open House').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [workingWithAgent, setWorkingWithAgent] = useState('No');
  const [timeline, setTimeline] = useState('Exploring / 3–6 Months');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/open-house/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingSlug: params?.slug,
          propertyAddress: propertyTitle,
          name,
          email,
          phone,
          workingWithAgent,
          timeline,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Please enter your name and phone or email.');
      } else {
        setSubmitted(true);
        setName('');
        setEmail('');
        setPhone('');
        setWorkingWithAgent('No');
        setTimeline('Exploring / 3–6 Months');
        setNotes('');
        setTimeout(() => setSubmitted(false), 5000);
      }
    } catch {
      setError('Could not submit right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A1628] text-white flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-lg bg-white text-gray-900 rounded-3xl shadow-2xl border-2 border-[#D4AF37] overflow-hidden">
        <div className="bg-[#0A1628] text-white px-6 py-6 text-center border-b-4 border-[#D4AF37]">
          <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#D4AF37] mb-1">
            Davis &amp; Garnett · Align Right Realty Carrollwood
          </div>
          <h1 className="text-2xl font-serif font-bold">Welcome! Please Sign In</h1>
          <p className="text-xs text-white/75 mt-1">{propertyTitle}</p>
        </div>

        {submitted ? (
          <div className="p-10 text-center space-y-3">
            <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
            <h2 className="text-2xl font-bold text-gray-900">Thank You for Visiting!</h2>
            <p className="text-sm text-gray-600">
              Enjoy your tour! We sent a quick welcome note to your inbox. This screen will reset for the next guest in a moment.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-4 px-5 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
            >
              Sign In Another Guest
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Full Name *
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Mobile Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(813) 555-0100"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Working With an Agent?
                </label>
                <select
                  value={workingWithAgent}
                  onChange={(e) => setWorkingWithAgent(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl border border-gray-200 text-sm bg-white"
                >
                  <option value="No">No — looking for representation</option>
                  <option value="Yes">Yes — already have an agent</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Buying Timeline
                </label>
                <select
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl border border-gray-200 text-sm bg-white"
                >
                  <option value="Ready Now (0–3 Months)">Ready Now (0–3 Months)</option>
                  <option value="Exploring / 3–6 Months">Exploring / 3–6 Months</option>
                  <option value="6–12+ Months">6–12+ Months</option>
                  <option value="Neighbor / Just Looking">Neighbor / Just Looking</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                What Are You Looking For? (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Neighborhood, bedrooms, pool, or questions about this home..."
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#D4AF37] text-[#0A1628] hover:bg-[#111111] hover:text-white font-extrabold text-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Signing In...' : 'Sign In & Get Property Info'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function PublicOpenHousePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A1628]" />}>
      <OpenHouseVisitorForm />
    </Suspense>
  );
}

