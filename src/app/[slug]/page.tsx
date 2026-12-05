import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import LinktreeProfile from '@/components/LinktreeProfile';
import JsonLd from '@/components/JsonLd';
import { kv_getListings, kv_getUsers } from '@/lib/kv';
import { buildPageMetadata, SITE_URL, TEAM_SAME_AS } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!slug.endsWith('-links')) {
    return { title: 'Davis & Garnett' };
  }
  const nameParts = slug.replace('-links', '').split('-');
  const first = nameParts[0] ? nameParts[0][0].toUpperCase() + nameParts[0].slice(1) : 'Davis';
  const last = nameParts[1] ? nameParts[1][0].toUpperCase() + nameParts[1].slice(1) : 'Garnett';
  const coverImage =
    first.toLowerCase() === 'mark'
      ? '/mark-commerical-banner-1.jpg'
      : first.toLowerCase() === 'rachael'
      ? '/rachael-banner-2.jpg'
      : undefined;

  return buildPageMetadata({
    title: `${first} ${last} | Direct Links & Listings — Davis & Garnett`,
    description: `Connect directly with ${first} ${last} at Davis & Garnett Real Estate Advisors, browse featured Tampa Bay properties, or schedule a quick call.`,
    path: `/${slug}`,
    image: coverImage,
    type: 'profile',
  });
}

export default async function LinktreePage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const { slug } = resolvedParams;

  if (!slug.endsWith('-links')) {
    notFound();
  }

  // Extract name parts, e.g., "mark-davis-links" -> ["mark", "davis"]
  const nameParts = slug.replace('-links', '').split('-');
  const firstName = nameParts[0]?.toLowerCase();
  const lastName = nameParts[1]?.toLowerCase();

  if (!firstName || !lastName) {
    notFound();
  }

  // Fetch users from KV
  const users = await kv_getUsers();
  const user = users.find(
    (u: any) =>
      u.firstName?.toLowerCase() === firstName &&
      u.lastName?.toLowerCase() === lastName
  );

  if (!user) {
    notFound();
  }

  // Fetch featured listings from KV
  const listings = await kv_getListings();
  const featuredListingsData = listings.filter((l: any) =>
    (user.featuredListings || []).includes(l.id)
  );

  return (
    <div className="min-h-screen bg-[#f9fafb]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          url: `${SITE_URL}/${slug}`,
          mainEntity: {
            '@type': 'Person',
            name: `${user.firstName} ${user.lastName}`,
            jobTitle: user.role || 'Commercial & Residential Real Estate Advisor',
            url: `${SITE_URL}/${slug}`,
            worksFor: { '@id': `${SITE_URL}/#organization` },
            sameAs: TEAM_SAME_AS,
          },
        }}
      />
      <div className="max-w-md mx-auto min-h-screen bg-white shadow-2xl sm:border-x sm:border-gray-200">
        <LinktreeProfile user={user} featuredListingsData={featuredListingsData} />
      </div>
    </div>
  );
}
