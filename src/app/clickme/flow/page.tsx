'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  PROJECT_STAGES,
  type ProjectType,
  type ProjectSummary,
} from '@/types/projects';
import { Plus, Phone, ExternalLink, RefreshCw, ArrowRight } from 'lucide-react';

const CATEGORY_TABS: { id: ProjectType; label: string }[] = [
  { id: 'residential_buyer', label: 'Residential Buyers' },
  { id: 'residential_seller', label: 'Residential Sellers' },
  { id: 'commercial', label: 'Commercial & Land' },
];

function DealPipelineContent() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<ProjectType>('residential_buyer');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'mark' | 'rachael'>('all');
  const [movingId, setMovingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/projects', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.projects)) {
        setProjects(data.projects.filter((p: ProjectSummary) => p.status !== 'archived'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
    const onUpdate = () => fetchProjects();
    window.addEventListener('clickme:data-updated', onUpdate);
    return () => window.removeEventListener('clickme:data-updated', onUpdate);
  }, [fetchProjects]);

  const moveProjectStage = async (projectId: string, nextStage: string) => {
    setMovingId(projectId);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_stage', stage: nextStage }),
      });
      if (res.ok) {
        setProjects((prev) =>
          prev.map((p) => (p.id === projectId ? { ...p, stage: nextStage } : p))
        );
        showToast(`Moved to ${nextStage} ✓`);
      } else {
        showToast('Could not update stage');
      }
    } finally {
      setMovingId(null);
    }
  };

  const stages = PROJECT_STAGES[category];
  const visibleProjects = projects.filter((p) => {
    if (p.type !== category) return false;
    if (ownerFilter !== 'all' && p.ownerAgent !== 'both' && p.ownerAgent !== ownerFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-5">
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-[#111111] text-[#D4AF37] text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">Deal Pipeline</h1>
          <p className="text-xs text-gray-500">
            Live stages synced directly with Client Projects — tap any stage dropdown to move a deal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-gray-200 bg-white p-0.5 text-xs font-semibold">
            {(
              [
                { id: 'all', label: 'Everyone' },
                { id: 'mark', label: 'Mark' },
                { id: 'rachael', label: 'Rachael' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOwnerFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  ownerFilter === f.id ? 'bg-[#111111] text-[#D4AF37]' : 'text-gray-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Link
            href="/clickme/projects?new=1"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-gray-800"
          >
            <Plus className="w-4 h-4" /> New Client Project
          </Link>
        </div>
      </div>

      {/* Category Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORY_TABS.map((t) => {
          const count = projects.filter((p) => p.type === t.id).length;
          const active = category === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setCategory(t.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                active
                  ? 'bg-[#111111] text-[#D4AF37] border-[#111111]'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  active ? 'bg-white/15 text-white' : 'bg-gray-100 text-gray-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
          <RefreshCw className="w-5 h-5 animate-spin text-[#D4AF37] mx-auto mb-2" />
          Loading live deal pipeline...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4 items-start">
          {stages.map((stageName, stageIdx) => {
            const stageDeals = visibleProjects.filter((p) => p.stage === stageName);
            const nextStage = stages[stageIdx + 1];

            return (
              <div
                key={stageName}
                className="bg-gray-100/80 border border-gray-200 rounded-2xl p-3 flex flex-col gap-3 min-h-[180px]"
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
                    {stageName}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-[11px] font-bold text-gray-700">
                    {stageDeals.length}
                  </span>
                </div>

                {stageDeals.length === 0 ? (
                  <div className="border border-dashed border-gray-300 rounded-xl p-4 text-center text-[11px] text-gray-400">
                    No deals in {stageName}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {stageDeals.map((deal) => {
                      const cleanPhone = String(deal.clientPhone || '').replace(/[^+\d]/g, '');
                      return (
                        <div
                          key={deal.id}
                          className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/clickme/projects/${deal.id}`}
                              className="text-sm font-extrabold text-gray-900 hover:text-[#9A7D3A] leading-snug"
                            >
                              {deal.title}
                            </Link>
                            <Link
                              href={`/clickme/projects/${deal.id}`}
                              className="text-gray-400 hover:text-gray-700 shrink-0"
                              title="Open Workspace"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </div>

                          <div className="text-xs text-gray-600 space-y-0.5">
                            <div className="font-semibold text-gray-800">{deal.clientName}</div>
                            {deal.propertyAddress && (
                              <div className="text-[11px] text-gray-500 truncate">
                                {deal.propertyAddress}
                              </div>
                            )}
                            <div className="text-[11px] text-gray-400">
                              {Math.max(0, (deal.todoTotal || 0) - (deal.todoDone || 0))} open tasks &middot;{' '}
                              {deal.ownerAgent === 'both'
                                ? 'Mark & Rachael'
                                : deal.ownerAgent === 'mark'
                                ? 'Mark'
                                : 'Rachael'}
                            </div>
                          </div>

                          {/* Touch-friendly stage mover + 1-tap call/next */}
                          <div className="pt-2 border-t border-gray-100 flex flex-col gap-1.5">
                            <select
                              aria-label={`Move ${deal.title} stage`}
                              disabled={movingId === deal.id}
                              value={deal.stage}
                              onChange={(e) => moveProjectStage(deal.id, e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-800"
                            >
                              {stages.map((s) => (
                                <option key={s} value={s}>
                                  Stage: {s}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center justify-between gap-1.5">
                              {cleanPhone ? (
                                <a
                                  href={`tel:${cleanPhone}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-[11px] font-semibold hover:bg-gray-200"
                                >
                                  <Phone className="w-3 h-3" /> Call
                                </a>
                              ) : (
                                <span />
                              )}
                              {nextStage && (
                                <button
                                  type="button"
                                  disabled={movingId === deal.id}
                                  onClick={() => moveProjectStage(deal.id, nextStage)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fdf8eb] text-[#9A7D3A] border border-[#D4AF37]/40 text-[11px] font-bold hover:bg-[#D4AF37] hover:text-[#111111]"
                                >
                                  Next <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DealPipelinePage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-gray-500">Loading Deal Pipeline...</div>
      }
    >
      <DealPipelineContent />
    </Suspense>
  );
}
