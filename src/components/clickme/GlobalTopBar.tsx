"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, Plus } from 'lucide-react';

interface SubTab {
  label: string;
  href: string;
  match: (path: string, search: string) => boolean;
}

export default function GlobalTopBar() {
  const pathname = usePathname();
  const [searchStr, setSearchStr] = useState('');

  useEffect(() => {
    setSearchStr(typeof window !== 'undefined' ? window.location.search : '');
  }, [pathname]);

  let sectionTabs: SubTab[] | null = null;

  if (pathname.startsWith('/clickme/crm') || pathname.startsWith('/clickme/flow')) {
    sectionTabs = [
      {
        label: 'Team Contacts',
        href: '/clickme/crm?view=team',
        match: (p, s) => p.startsWith('/clickme/crm') && !s.includes('view=my'),
      },
      {
        label: 'My Contacts',
        href: '/clickme/crm?view=my',
        match: (p, s) => p.startsWith('/clickme/crm') && s.includes('view=my'),
      },
      {
        label: 'Team Pipeline',
        href: '/clickme/flow?view=team',
        match: (p, s) => p.startsWith('/clickme/flow') && !s.includes('view=my'),
      },
      {
        label: 'My Pipeline',
        href: '/clickme/flow?view=my',
        match: (p, s) => p.startsWith('/clickme/flow') && s.includes('view=my'),
      },
    ];
  } else if (pathname.startsWith('/clickme/listings') || pathname.startsWith('/clickme/lofty')) {
    sectionTabs = [
      {
        label: 'In-House Listings',
        href: '/clickme/listings',
        match: (p) => p === '/clickme/listings' || p.startsWith('/clickme/listings/edit'),
      },
      {
        label: 'Add Listing',
        href: '/clickme/listings/add',
        match: (p) => p === '/clickme/listings/add',
      },
      {
        label: 'Lofty & IDX Sync',
        href: '/clickme/lofty',
        match: (p) => p.startsWith('/clickme/lofty'),
      },
    ];
  } else if (pathname.startsWith('/clickme/image-review') || pathname.startsWith('/clickme/assets')) {
    sectionTabs = [
      {
        label: 'Image Review & Swap',
        href: '/clickme/image-review',
        match: (p) => p.startsWith('/clickme/image-review'),
      },
      {
        label: 'Brand Assets',
        href: '/clickme/assets',
        match: (p) => p.startsWith('/clickme/assets'),
      },
    ];
  } else if (
    pathname.startsWith('/clickme/settings') ||
    pathname.startsWith('/clickme/team') ||
    pathname.startsWith('/clickme/locations') ||
    pathname.startsWith('/clickme/email-previews')
  ) {
    sectionTabs = [
      {
        label: 'Profile & Linktree',
        href: '/clickme/settings',
        match: (p) => p.startsWith('/clickme/settings'),
      },
      {
        label: 'Team Access',
        href: '/clickme/team',
        match: (p) => p.startsWith('/clickme/team'),
      },
      {
        label: 'Google Locations',
        href: '/clickme/locations',
        match: (p) => p.startsWith('/clickme/locations'),
      },
      {
        label: 'Website Emails',
        href: '/clickme/email-previews',
        match: (p) => p.startsWith('/clickme/email-previews'),
      },
      {
        label: 'Lofty & IDX',
        href: '/clickme/lofty',
        match: (p) => p.startsWith('/clickme/lofty'),
      },
    ];
  }

  return (
    <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-gray-200 px-4 sm:px-6 py-2.5">
      <div className="flex items-center justify-between gap-3">
        {/* Global Ctrl+K Search Trigger */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('clickme:open-search'))}
          className="flex-1 max-w-xl flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 text-left transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 text-xs sm:text-sm text-gray-500 truncate">
            <Search className="w-4 h-4 text-gray-400 shrink-0" />
            <span className="truncate">Search client, project, address, MLS#, task, or note...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-bold text-gray-500 bg-white border border-gray-200 rounded">
            Ctrl K
          </kbd>
        </button>

        {/* Global + Quick Capture Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('clickme:open-quick-add', { detail: { tab: 'todo' } })
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Quick Add</span>
          </button>
        </div>
      </div>

      {/* Clean Contextual Sub-Tabs (Keeps Left Sidebar Ultra-Clean 8+1) */}
      {sectionTabs && (
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2.5 mt-2.5 border-t border-gray-100">
          {sectionTabs.map((st) => {
            const active = st.match(pathname, searchStr);
            return (
              <Link
                key={st.href}
                href={st.href}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#e6fffa] text-[#319795] border border-[#4fd1c5]/40'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                {st.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

