"use client";

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

interface TreeChild {
  name: string;
  href: string;
  match: (p: string, s: string) => boolean;
}

interface TreeItem {
  name: string;
  href: string;
  badge?: string;
  match: (p: string, s: string) => boolean;
  icon: React.ReactNode;
  children?: TreeChild[];
}

interface TreeGroup {
  groupName: string;
  items: TreeItem[];
}

function DashboardSidebarInner() {
  const [isExpanded, setIsExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchStr = searchParams.toString() ? `?${searchParams.toString()}` : '';

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) setCurrentUser(data.user);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, searchStr]);

  const toggleParent = (name: string) => {
    setCollapsedParents((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const navGroups: TreeGroup[] = [
    {
      groupName: 'Daily Work',
      items: [
        {
          name: 'Today',
          href: '/clickme',
          match: (p) => p === '/clickme',
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7"></rect>
              <rect x="14" y="3" width="7" height="7"></rect>
              <rect x="14" y="14" width="7" height="7"></rect>
              <rect x="3" y="14" width="7" height="7"></rect>
            </svg>
          ),
        },
        {
          name: 'Projects & To-Dos',
          href: '/clickme/projects',
          match: (p) => p.startsWith('/clickme/projects'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 11l3 3L22 4"></path>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
            </svg>
          ),
          children: [
            {
              name: 'All Client Projects',
              href: '/clickme/projects',
              match: (p, s) =>
                p.startsWith('/clickme/projects') && !s.includes('view=todos') && !s.includes('view=rollcall'),
            },
            {
              name: 'All To-Do Lists',
              href: '/clickme/projects?view=todos',
              match: (p, s) => p.startsWith('/clickme/projects') && s.includes('view=todos'),
            },
            {
              name: 'Weekly Client Check-In',
              href: '/clickme/projects?view=rollcall',
              match: (p, s) => p.startsWith('/clickme/projects') && s.includes('view=rollcall'),
            },
          ],
        },
        {
          name: 'Calendar & Schedule',
          href: '/clickme/schedule',
          match: (p) => p.startsWith('/clickme/schedule'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
          ),
        },
        {
          name: 'People & CRM',
          href: '/clickme/crm?view=team',
          match: (p) => p.startsWith('/clickme/crm') || p.startsWith('/clickme/flow'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
          ),
          children: [
            {
              name: 'Team Contacts',
              href: '/clickme/crm?view=team',
              match: (p, s) => p.startsWith('/clickme/crm') && !s.includes('view=my'),
            },
            {
              name: 'My Contacts',
              href: '/clickme/crm?view=my',
              match: (p, s) => p.startsWith('/clickme/crm') && s.includes('view=my'),
            },
            {
              name: 'Deal Pipeline',
              href: '/clickme/flow?view=team',
              match: (p) => p.startsWith('/clickme/flow'),
            },
          ],
        },
        {
          name: 'Inbox',
          href: '/clickme/communications',
          match: (p) => p.startsWith('/clickme/communications'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
              <polyline points="22,6 12,13 2,6"></polyline>
            </svg>
          ),
        },
      ],
    },
    {
      groupName: 'Listings & Marketing',
      items: [
        {
          name: 'Listings',
          href: '/clickme/listings',
          match: (p) => p.startsWith('/clickme/listings') || p.startsWith('/clickme/open-house'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
              <polyline points="9 22 9 12 15 12 15 22"></polyline>
            </svg>
          ),
          children: [
            {
              name: 'In-House Listings',
              href: '/clickme/listings',
              match: (p) => p === '/clickme/listings' || p.startsWith('/clickme/listings/edit'),
            },
            {
              name: 'Add New Listing',
              href: '/clickme/listings/add',
              match: (p) => p === '/clickme/listings/add',
            },
            {
              name: 'Open House Sign-In',
              href: '/clickme/open-house',
              match: (p) => p.startsWith('/clickme/open-house'),
            },
          ],
        },
        {
          name: 'Marketing Studio',
          href: '/clickme/marketing',
          match: (p) => p.startsWith('/clickme/marketing'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 20h9"></path>
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
            </svg>
          ),
          children: [
            {
              name: 'Write & Publish',
              href: '/clickme/marketing?tab=writer',
              match: (p, s) =>
                p.startsWith('/clickme/marketing') && (!s.includes('tab=') || s.includes('tab=writer')),
            },
            {
              name: 'Social Media Launchpad',
              href: '/clickme/marketing?tab=social',
              match: (p, s) => p.startsWith('/clickme/marketing') && s.includes('tab=social'),
            },
            {
              name: 'Branded Emails & Drips',
              href: '/clickme/marketing?tab=email',
              match: (p, s) => p.startsWith('/clickme/marketing') && s.includes('tab=email'),
            },
            {
              name: 'Published Library',
              href: '/clickme/marketing?tab=library',
              match: (p, s) => p.startsWith('/clickme/marketing') && s.includes('tab=library'),
            },
          ],
        },
        {
          name: 'Asset Library & Photos',
          href: '/clickme/assets',
          match: (p) => p.startsWith('/clickme/assets') || p.startsWith('/clickme/image-review'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          ),
          children: [
            {
              name: 'Brand Asset Library',
              href: '/clickme/assets',
              match: (p) => p.startsWith('/clickme/assets'),
            },
            {
              name: 'Site Photo Review',
              href: '/clickme/image-review',
              match: (p) => p.startsWith('/clickme/image-review'),
            },
          ],
        },
      ],
    },
    {
      groupName: 'Integrations & Tools',
      items: [
        {
          name: 'Lofty & IDX',
          href: '/clickme/lofty',
          badge: 'Ready',
          match: (p) => p.startsWith('/clickme/lofty'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
          ),
        },
        {
          name: 'Real Estate Calculators',
          href: '/clickme/tools',
          match: (p) => p.startsWith('/clickme/tools'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="4" y="2" width="16" height="20" rx="2"></rect>
              <line x1="8" y1="6" x2="16" y2="6"></line>
              <line x1="8" y1="14" x2="8.01" y2="14"></line>
              <line x1="12" y1="14" x2="12.01" y2="14"></line>
              <line x1="16" y1="14" x2="16.01" y2="14"></line>
              <line x1="8" y1="18" x2="8.01" y2="18"></line>
              <line x1="12" y1="18" x2="12.01" y2="18"></line>
              <line x1="16" y1="18" x2="16.01" y2="18"></line>
            </svg>
          ),
        },
      ],
    },
    {
      groupName: 'Admin & Settings',
      items: [
        {
          name: 'Settings & Admin',
          href: '/clickme/settings',
          match: (p) =>
            p.startsWith('/clickme/settings') ||
            p.startsWith('/clickme/team') ||
            p.startsWith('/clickme/locations') ||
            p.startsWith('/clickme/email-previews'),
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          ),
          children: [
            {
              name: 'Profile & Linktree',
              href: '/clickme/settings',
              match: (p) => p.startsWith('/clickme/settings'),
            },
            {
              name: 'Team & Logins',
              href: '/clickme/team',
              match: (p) => p.startsWith('/clickme/team'),
            },
            {
              name: 'Google Locations',
              href: '/clickme/locations',
              match: (p) => p.startsWith('/clickme/locations'),
            },
            {
              name: 'Website Emails',
              href: '/clickme/email-previews',
              match: (p) => p.startsWith('/clickme/email-previews'),
            },
          ],
        },
      ],
    },
  ];

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/clickme';
  };

  const renderSidebarBody = (expandedView: boolean, isMobileDrawer: boolean) => (
    <>
      <div
        style={{
          padding: expandedView ? '1.2rem 1.35rem' : '1.5rem 0',
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: expandedView ? 'space-between' : 'center',
          flexShrink: 0,
        }}
      >
        <div>
          <Link
            href="/clickme"
            onClick={() => isMobileDrawer && setMobileOpen(false)}
            style={{ display: 'inline-block', marginBottom: '0.15rem' }}
          >
            {expandedView ? (
              <img
                src="/clickme-life-logo-medium.png"
                alt="ClickMe.life"
                style={{ height: '28px', width: 'auto', display: 'block' }}
              />
            ) : (
              <img
                src="/clickme-life-logo-small.png"
                alt="C"
                style={{ height: '28px', width: 'auto', display: 'block', margin: '0 auto' }}
              />
            )}
          </Link>
          {expandedView && (
            <p
              style={{
                color: '#9A7D3A',
                fontSize: '0.68rem',
                marginTop: '0.2rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1.2px',
              }}
            >
              Davis &amp; Garnett OS
            </p>
          )}
        </div>
        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close portal menu"
            className="p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>

      <nav
        style={{
          padding: expandedView ? '0.85rem 0' : '0.85rem 0.45rem',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
        {navGroups.map((group, idx) => (
          <div key={idx} style={{ marginBottom: '1rem' }}>
            {expandedView && (
              <div
                style={{
                  padding: '0 1.25rem',
                  fontSize: '0.67rem',
                  fontWeight: 800,
                  color: '#9ca3af',
                  textTransform: 'uppercase',
                  letterSpacing: '1.1px',
                  marginBottom: '0.35rem',
                }}
              >
                {group.groupName}
              </div>
            )}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.15rem',
                padding: expandedView ? '0 0.7rem' : '0',
              }}
            >
              {group.items.map((item) => {
                const isActive = item.match(pathname, searchStr);
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const isTreeOpen = !collapsedParents[item.name];

                return (
                  <div key={item.name}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        background: isActive ? '#e6fffa' : 'transparent',
                        borderRadius: '8px',
                        borderLeft: `3px solid ${isActive ? '#319795' : 'transparent'}`,
                        transition: 'all 0.15s',
                      }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => isMobileDrawer && setMobileOpen(false)}
                        style={{
                          textDecoration: 'none',
                          flex: 1,
                          minWidth: 0,
                          padding: expandedView ? '0.52rem 0.65rem' : '0.7rem',
                          color: isActive ? '#234e52' : '#374151',
                          fontWeight: isActive ? 700 : 600,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: expandedView ? 'flex-start' : 'center',
                          gap: expandedView ? '0.6rem' : '0',
                          whiteSpace: 'nowrap',
                          fontSize: '0.86rem',
                        }}
                        title={!expandedView ? item.name : undefined}
                      >
                        <span style={{ color: isActive ? '#319795' : '#6b7280', flexShrink: 0 }}>
                          {item.icon}
                        </span>
                        {expandedView && <span className="truncate">{item.name}</span>}
                        {expandedView && item.badge && (
                          <span className="ml-auto px-1.5 py-0.5 rounded-full bg-[#fdf8eb] border border-[#D4AF37]/50 text-[#9A7D3A] text-[9px] font-extrabold uppercase">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                      {expandedView && hasChildren && (
                        <button
                          type="button"
                          onClick={() => toggleParent(item.name)}
                          aria-label={`Toggle ${item.name} sub-items`}
                          className="p-1.5 mr-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            style={{
                              transform: isTreeOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                              transition: 'transform 0.15s',
                            }}
                          >
                            <polyline points="9 18 15 12 9 6"></polyline>
                          </svg>
                        </button>
                      )}
                    </div>

                    {/* Always-Visible Module Tree Sub-Items */}
                    {expandedView && hasChildren && isTreeOpen && (
                      <div
                        style={{
                          marginLeft: '1.15rem',
                          paddingLeft: '0.75rem',
                          borderLeft: '2px solid #e5e7eb',
                          marginTop: '0.15rem',
                          marginBottom: '0.35rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.1rem',
                        }}
                      >
                        {item.children!.map((child) => {
                          const childActive = child.match(pathname, searchStr);
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              onClick={() => isMobileDrawer && setMobileOpen(false)}
                              style={{
                                textDecoration: 'none',
                                padding: '0.34rem 0.55rem',
                                borderRadius: '6px',
                                fontSize: '0.78rem',
                                fontWeight: childActive ? 700 : 500,
                                color: childActive ? '#0f766e' : '#6b7280',
                                background: childActive ? '#f0fdfa' : 'transparent',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                              }}
                            >
                              <span
                                style={{
                                  width: '5px',
                                  height: '5px',
                                  borderRadius: '50%',
                                  background: childActive ? '#319795' : '#d1d5db',
                                  flexShrink: 0,
                                }}
                              />
                              <span className="truncate">{child.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div
        style={{
          padding: expandedView ? '0.9rem 1.15rem' : '0.9rem 0.5rem',
          borderTop: '1px solid #e5e7eb',
          background: '#f9fafb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            width: '100%',
            justifyContent: expandedView ? 'flex-start' : 'center',
            marginBottom: '0.7rem',
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              backgroundColor: '#e6fffa',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              color: '#319795',
              border: '2px solid #4fd1c5',
              flexShrink: 0,
              overflow: 'hidden',
            }}
          >
            {currentUser?.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt="Avatar"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              `${currentUser?.firstName?.[0] || 'D'}${currentUser?.lastName?.[0] || 'G'}`
            )}
          </div>
          {expandedView && (
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  color: '#111827',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Loading...'}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600 }}>
                {currentUser?.role || '...'}
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', width: '100%', gap: '0.5rem' }}>
          {!isMobileDrawer && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              style={{
                background: 'transparent',
                border: '1px solid #d1d5db',
                color: '#6b7280',
                flex: 1,
                height: '34px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
              title={isExpanded ? 'Collapse Sidebar' : 'Expand Sidebar'}
            >
              {isExpanded ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              )}
            </button>
          )}

          {expandedView && (
            <button
              type="button"
              onClick={handleLogout}
              style={{
                background: '#fef2f2',
                border: '1px solid #fca5a5',
                color: '#ef4444',
                flex: 1,
                height: '34px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.78rem',
              }}
            >
              Sign Out
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <>
      <header className="lg:hidden sticky top-0 z-40 w-full shrink-0 h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between shadow-xs print:hidden">
        <Link href="/clickme" className="flex items-center gap-2.5 min-w-0">
          <img src="/clickme-life-logo-medium.png" alt="ClickMe" className="h-7 w-auto object-contain" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 truncate">
            Portal
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/clickme/crm"
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold"
          >
            CRM
          </Link>
          <Link
            href="/clickme/projects"
            className="px-2.5 py-1.5 rounded-lg bg-[#e6fffa] text-[#319795] text-xs font-bold"
          >
            Projects
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open portal navigation"
            className="w-10 h-10 rounded-lg border border-gray-200 bg-gray-50 text-gray-800 flex items-center justify-center active:bg-gray-100"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[290px] max-w-[85vw] h-full bg-white shadow-2xl flex flex-col z-10 overflow-hidden">
            {renderSidebarBody(true, true)}
          </aside>
        </div>
      )}

      <aside
        className="hidden lg:flex flex-col shrink-0 bg-white border-r border-gray-200 print:hidden"
        style={{
          width: isExpanded ? '244px' : '78px',
          boxShadow: '4px 0 15px rgba(0,0,0,0.02)',
          zIndex: 10,
          transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          height: '100vh',
          position: 'sticky',
          top: 0,
        }}
      >
        {renderSidebarBody(isExpanded, false)}
      </aside>
    </>
  );
}

export default function DashboardSidebar() {
  return (
    <Suspense fallback={<aside className="hidden lg:flex w-[285px] bg-white border-r border-gray-200" />}>
      <DashboardSidebarInner />
    </Suspense>
  );
}
