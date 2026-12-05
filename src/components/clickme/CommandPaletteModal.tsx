"use client";

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  FolderKanban,
  CheckSquare,
  Users,
  Building2,
  Mail,
  ArrowRight,
  X,
  CalendarDays,
  Plus,
  FileText,
} from 'lucide-react';

interface SearchHit {
  id: string;
  group:
    | 'Projects'
    | 'To-Dos & Milestones'
    | 'Calendar'
    | 'People (CRM)'
    | 'Listings'
    | 'Marketing'
    | 'Inbox';
  title: string;
  subtitle: string;
  badge?: string;
  href: string;
}

const QUICK_JUMPS = [
  { label: 'New Client Project', href: '/clickme/projects?new=1', icon: Plus },
  { label: 'Open Calendar', href: '/clickme/schedule', icon: CalendarDays },
  { label: 'Open CRM Contacts', href: '/clickme/crm?view=team', icon: Users },
  { label: 'View Listings', href: '/clickme/listings', icon: Building2 },
];

export default function CommandPaletteModal() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    const onOpenEvent = () => setIsOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('clickme:open-search', onOpenEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('clickme:open-search', onOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 40);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          const raw: SearchHit[] = data.results || [];
          const trimmed = query.trim() ? raw : raw.slice(0, 6);
          setResults(trimmed);
          setActiveIndex(0);
        }
      } catch (e: any) {
        if (e?.name !== 'AbortError') console.error(e);
      } finally {
        setLoading(false);
      }
    }, 140);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  if (!isOpen) return null;

  const navigateTo = (href: string) => {
    setIsOpen(false);
    setQuery('');
    router.push(href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(results.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      navigateTo(results[activeIndex].href);
    }
  };

  const getGroupIcon = (group: SearchHit['group']) => {
    switch (group) {
      case 'Projects':
        return <FolderKanban className="w-4 h-4 text-[#9A7D3A]" />;
      case 'To-Dos & Milestones':
        return <CheckSquare className="w-4 h-4 text-emerald-600" />;
      case 'Calendar':
        return <CalendarDays className="w-4 h-4 text-teal-600" />;
      case 'People (CRM)':
        return <Users className="w-4 h-4 text-blue-600" />;
      case 'Listings':
        return <Building2 className="w-4 h-4 text-amber-600" />;
      case 'Marketing':
        return <FileText className="w-4 h-4 text-rose-600" />;
      case 'Inbox':
        return <Mail className="w-4 h-4 text-purple-600" />;
      default:
        return <Search className="w-4 h-4 text-gray-500" />;
    }
  };

  // Group results while keeping a flat index matching visual order
  const groups = Array.from(new Set(results.map((r) => r.group)));
  const orderedResults = groups.flatMap((g) => results.filter((r) => r.group === g));

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-4"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, projects, addresses, or tasks..."
            className="flex-1 text-base text-gray-900 placeholder:text-gray-400 outline-none bg-transparent"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-2 py-0.5 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100"
            >
              Clear
            </button>
          )}
          {loading && (
            <span className="text-[11px] font-semibold text-gray-400">Searching...</span>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {!query.trim() && (
            <div className="pb-2 border-b border-gray-100">
              <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Quick Actions
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {QUICK_JUMPS.map((qItem) => {
                  const Icon = qItem.icon;
                  return (
                    <button
                      key={qItem.href}
                      type="button"
                      onClick={() => navigateTo(qItem.href)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-[#fdf8eb] hover:text-[#9A7D3A] transition-colors text-left"
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{qItem.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {orderedResults.length === 0 && !loading ? (
            <div className="py-6 text-center text-sm text-gray-500">
              {query.trim()
                ? `No matches for "${query}". Try a name, street, MLS#, or task keyword.`
                : 'Start typing to search across Projects, Tasks, People, Listings, and Calendar.'}
            </div>
          ) : (
            groups.map((grp) => (
              <div key={grp}>
                <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  {grp}
                </div>
                <div className="space-y-1">
                  {orderedResults
                    .filter((r) => r.group === grp)
                    .map((hit) => {
                      const flatIdx = orderedResults.findIndex((x) => x.id === hit.id);
                      const isSel = flatIdx === activeIndex;
                      return (
                        <button
                          key={hit.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          onClick={() => navigateTo(hit.href)}
                          className={`w-full text-left flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                            isSel ? 'bg-[#fdf8eb] ring-1 ring-[#D4AF37]/50' : 'hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0">
                              {getGroupIcon(hit.group)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-gray-900 truncate">
                                {hit.title}
                              </div>
                              <div className="text-xs text-gray-500 truncate">{hit.subtitle}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {hit.badge && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                                {hit.badge}
                              </span>
                            )}
                            <ArrowRight className="w-3.5 h-3.5 text-gray-400" />
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            ))
          )}

        </div>

        <div className="hidden sm:flex px-4 py-2 bg-gray-50 border-t border-gray-100 items-center justify-between text-[11px] text-gray-400">
          <span>Use ↑ ↓ to navigate, Enter to jump</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}

