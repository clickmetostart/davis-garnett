"use client";

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Search, Plus, ChevronRight } from 'lucide-react';

interface SubTab {
  label: string;
  href: string;
  match: (path: string, search: string) => boolean;
}

function GlobalTopBarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchStr = searchParams.toString() ? `?${searchParams.toString()}` : '';

  let moduleName = 'Today';
  let sectionTabs: SubTab[] | null = null;

  if (pathname.startsWith('/clickme/projects')) {
    moduleName = 'Projects & To-Dos';
    sectionTabs = [
      {
        label: 'All Client Projects',
        href: '/clickme/projects',
        match: (p, s) =>
          p.startsWith('/clickme/projects') && !s.includes('view=todos') && !s.includes('view=rollcall'),
      },
      {
        label: 'All To-Do Lists',
        href: '/clickme/projects?view=todos',
        match: (p, s) => p.startsWith('/clickme/projects') && s.includes('view=todos'),
      },
      {
        label: 'Weekly Client Check-In',
        href: '/clickme/projects?view=rollcall',
        match: (p, s) => p.startsWith('/clickme/projects') && s.includes('view=rollcall'),
      },
    ];
  } else if (pathname.startsWith('/clickme/schedule')) {
    moduleName = 'Calendar & Schedule';
  } else if (pathname.startsWith('/clickme/crm') || pathname.startsWith('/clickme/flow')) {
    moduleName = 'People & CRM';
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
        label: 'Deal Pipeline',
        href: '/clickme/flow?view=team',
        match: (p) => p.startsWith('/clickme/flow'),
      },
    ];
  } else if (pathname.startsWith('/clickme/communications')) {
    moduleName = 'Inbox';
  } else if (
    pathname.startsWith('/clickme/listings') ||
    pathname.startsWith('/clickme/open-house')
  ) {
    moduleName = 'Listings';
    sectionTabs = [
      {
        label: 'In-House Listings',
        href: '/clickme/listings',
        match: (p) => p === '/clickme/listings' || p.startsWith('/clickme/listings/edit'),
      },
      {
        label: 'Add New Listing',
        href: '/clickme/listings/add',
        match: (p) => p === '/clickme/listings/add',
      },
      {
        label: 'Open House Sign-In',
        href: '/clickme/open-house',
        match: (p) => p.startsWith('/clickme/open-house'),
      },
      {
        label: 'Lofty & IDX Integration',
        href: '/clickme/lofty',
        match: (p) => p.startsWith('/clickme/lofty'),
      },
    ];
  } else if (pathname.startsWith('/clickme/lofty')) {
    moduleName = 'Lofty & IDX Integration';
    sectionTabs = [
      {
        label: 'Lofty & IDX Bridge',
        href: '/clickme/lofty',
        match: (p) => p.startsWith('/clickme/lofty'),
      },
      {
        label: 'In-House Listings',
        href: '/clickme/listings',
        match: (p) => p === '/clickme/listings',
      },
    ];
  } else if (pathname.startsWith('/clickme/marketing')) {
    moduleName = 'Marketing Studio';
    sectionTabs = [
      {
        label: 'Write & Publish',
        href: '/clickme/marketing?tab=writer',
        match: (p, s) =>
          p.startsWith('/clickme/marketing') && (!s.includes('tab=') || s.includes('tab=writer')),
      },
      {
        label: 'Social Media Launchpad',
        href: '/clickme/marketing?tab=social',
        match: (p, s) => p.startsWith('/clickme/marketing') && s.includes('tab=social'),
      },
      {
        label: 'Branded Emails & Drips',
        href: '/clickme/marketing?tab=email',
        match: (p, s) => p.startsWith('/clickme/marketing') && s.includes('tab=email'),
      },
      {
        label: 'Published Library',
        href: '/clickme/marketing?tab=library',
        match: (p, s) => p.startsWith('/clickme/marketing') && s.includes('tab=library'),
      },
    ];
  } else if (
    pathname.startsWith('/clickme/image-review') ||
    pathname.startsWith('/clickme/assets')
  ) {
    moduleName = 'Asset Library & Photos';
    sectionTabs = [
      {
        label: 'Brand Asset Library',
        href: '/clickme/assets',
        match: (p) => p.startsWith('/clickme/assets'),
      },
      {
        label: 'Site Photo Review',
        href: '/clickme/image-review',
        match: (p) => p.startsWith('/clickme/image-review'),
      },
    ];
  } else if (pathname.startsWith('/clickme/tools')) {
    moduleName = 'Real Estate Calculators';
  } else if (
    pathname.startsWith('/clickme/settings') ||
    pathname.startsWith('/clickme/team') ||
    pathname.startsWith('/clickme/locations') ||
    pathname.startsWith('/clickme/email-previews')
  ) {
    moduleName = 'Settings & Admin';
    sectionTabs = [
      {
        label: 'Profile & Linktree',
        href: '/clickme/settings',
        match: (p) => p.startsWith('/clickme/settings'),
      },
      {
        label: 'Team & Logins',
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
    ];
  }

  const activeTabLabel = sectionTabs?.find((t) => t.match(pathname, searchStr))?.label;

  return (
    <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-gray-200 px-4 sm:px-6 py-2.5 print:hidden">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('clickme:open-search'))}
          className="flex-1 max-w-xl flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 text-left transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 text-xs sm:text-sm text-gray-500 truncate">
            <Search className="w-4 h-4 text-gray-400 shrink-0" />
            <span className="truncate">Search anyone, any property, or any to-do...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-bold text-gray-500 bg-white border border-gray-200 rounded">
            Ctrl K
          </kbd>
        </button>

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

      {/* Breadcrumb + Very Visible Sub-Section Tabs */}
      {sectionTabs && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-gray-100">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold text-gray-500">
            <Link href="/clickme" className="hover:text-gray-900">
              Portal
            </Link>
            <ChevronRight className="w-3 h-3 text-gray-400" />
            <span className="text-gray-700">{moduleName}</span>
            {activeTabLabel && (
              <>
                <ChevronRight className="w-3 h-3 text-gray-400" />
                <span className="text-[#319795]">{activeTabLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {sectionTabs.map((st) => {
              const active = st.match(pathname, searchStr);
              return (
                <Link
                  key={st.href}
                  href={st.href}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#111111] text-[#D4AF37] shadow-xs'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-gray-900'
                  }`}
                >
                  {st.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function GlobalTopBar() {
  return (
    <Suspense
      fallback={
        <div className="sticky top-0 z-30 bg-white border-b border-gray-200 px-6 py-3 h-14" />
      }
    >
      <GlobalTopBarInner />
    </Suspense>
  );
}
