import { PORTAL_CONFIG } from '@/lib/portalConfig';
import { kv_getCmsPosts, kv_getListings } from '@/lib/kv';
import listingsData from '@/data/listings.json';
import { DEVELOPMENTS } from '@/data/developments';
import { ALL_GUIDES_AND_QUESTIONS, AREAS, EVENTS, ARTICLES } from '@/data/knowledgeHub';
import { LIVE_GLOSSARY_TERMS } from '@/data/glossary';
import { LIVE_TOPIC_HUBS } from '@/data/topicHubs';
import { LIVE_GUIDED_TOURS } from '@/data/tours';
import { getLiveMarketReports } from '@/data/marketReports';

export type RoleHatKey =
  | 'community_voice'
  | 'listing_agent'
  | 'buyers_agent'
  | 'commercial_investor'
  | 'open_house_sales';

export const ROLE_HAT_CONFIG: Record<
  RoleHatKey,
  { label: string; focus: string; ctaStyle: string }
> = {
  community_voice: {
    label: 'Community Voice & Local Guide',
    focus:
      'Highlight Tampa Bay neighborhoods, local schools, lifestyle, parks, flood/HOA tips, and helpful neighborly guidance without sounding salesy.',
    ctaStyle: 'Invite readers to reply with neighborhood questions or explore local Tampa Bay guides.',
  },
  listing_agent: {
    label: 'Listing Agent (For Sellers)',
    focus:
      'Focus on seller prep, pricing accuracy, staging & photography presentation, strategic marketing, and net proceeds.',
    ctaStyle: 'Invite homeowners to request a pricing conversation or try the Seller Net Proceeds Calculator.',
  },
  buyers_agent: {
    label: "Buyer's Agent (For Buyers)",
    focus:
      'Focus on current mortgage rates, rate buydowns, Florida housing/loan programs, inspection protections, flood/insurance clarity, and touring strategy.',
    ctaStyle: 'Invite buyers to run numbers on the Mortgage Calculator or set up a custom home tour.',
  },
  commercial_investor: {
    label: 'Commercial & Land Advisor',
    focus:
      'Focus on cap rates, NNN/CAM leases, zoning, owner-user buildings, land acreage, and 1031 exchange timelines.',
    ctaStyle: 'Invite investors/business owners to explore Commercial Cap Rate, Rent, or 1031 Deadline calculators.',
  },
  open_house_sales: {
    label: 'Open House & Recent Sales',
    focus:
      'Spotlight upcoming open houses, fresh listings, or recent closed sales — what buyers loved, what moved the deal, and what it means for neighbors.',
    ctaStyle: 'Invite neighbors and buyers to stop by, schedule a private showing, or ask what their property could sell for.',
  },
};

export const TRENDING_STARTERS: Array<{
  id: string;
  label: string;
  contentType: 'article' | 'guide' | 'qa' | 'event' | 'listing_spotlight';
  roleHat: RoleHatKey;
  topic: string;
}> = [
  {
    id: 'rates',
    label: '📉 Mortgage Rates & Buydowns',
    contentType: 'article',
    roleHat: 'buyers_agent',
    topic: 'Where Tampa Bay Mortgage Rates Stand Right Now & How 2-1 Buydowns Help Buyers',
  },
  {
    id: 'programs',
    label: '🏠 New Loan & FL Housing Programs',
    contentType: 'guide',
    roleHat: 'buyers_agent',
    topic: 'New Florida Homebuyer Loan & Down-Payment Assistance Programs You Should Know About',
  },
  {
    id: 'open_house',
    label: '🏡 Weekend Open House',
    contentType: 'event',
    roleHat: 'open_house_sales',
    topic: 'Weekend Open House Invitation & Neighborhood Tour in Tampa Bay',
  },
  {
    id: 'just_sold',
    label: '🎉 Just Sold / Recent Sales',
    contentType: 'article',
    roleHat: 'open_house_sales',
    topic: 'What Just Sold Around Tampa Bay & What It Means If You Are Thinking of Moving',
  },
  {
    id: 'community',
    label: '🌴 Community Voice',
    contentType: 'guide',
    roleHat: 'community_voice',
    topic: 'Local Tampa Bay Neighborhood Spotlight: Lifestyle, Schools, Parks & Hidden Gems',
  },
  {
    id: 'commercial',
    label: '🏢 Commercial & Land Trends',
    contentType: 'article',
    roleHat: 'commercial_investor',
    topic: 'Tampa Bay Commercial, Mixed-Use & Land Opportunities Business Owners Are Watching',
  },
];

export const DAVIS_GARNETT_BRAND_DNA = `
Brand: ${PORTAL_CONFIG.brandName} (${PORTAL_CONFIG.shortName})
Brokerage: ${PORTAL_CONFIG.brokerageName} (License BK3401606)
Website: ${PORTAL_CONFIG.siteUrl}
Coverage: Tampa Bay & 15+ Central Florida counties (South Tampa, Bayshore, Hyde Park, Davis Islands, Carrollwood, Lutz, Land O' Lakes, Wesley Chapel, St. Petersburg, Clearwater, Brandon, Bradenton, Polk/Central FL).
Specialty: Dual-certified Residential & Commercial + Land Advisors — clients never have to pick between a residential agent and a commercial agent.
Tone & Voice Rules:
- Warm, honest, calm, practical, and easy to understand (zero stiff corporate jargon or fake hype).
- Back up points with real local context (HOA/CDD clarity, flood zones, insurance/roof age, NNN leases, 1031 timelines).
- Strictly follow Fair Housing laws (never steer or reference protected classes).
- Always sound like a real, helpful Tampa Bay neighbor and advisor.
`.trim();

export function buildBrandSystemInstruction(
  agentVoice = 'Mark Davis & Rachael Garnett',
  roleHat: RoleHatKey = 'community_voice'
): string {
  const mark = PORTAL_CONFIG.advisors.find((a) => a.key === 'mark')!;
  const rachael = PORTAL_CONFIG.advisors.find((a) => a.key === 'rachael')!;
  const hint = agentVoice.toLowerCase();

  let voiceBlock = '';
  if (hint.includes('mark') && !hint.includes('rachael')) {
    voiceBlock = `Speaking as ${mark.name} (${mark.license}, ${mark.phone}, ${mark.email}):
- Calm, practical, detail-oriented co-founder of Davis & Garnett.
- Loves digging into the numbers, checking zoning/property details early, and making sure every residential, commercial, or land deal makes clear sense.`;
  } else if (hint.includes('rachael') && !hint.includes('mark')) {
    voiceBlock = `Speaking as ${rachael.name} (${rachael.license}, ${rachael.phone}, ${rachael.email}):
- Warm, honest, approachable co-founder of Davis & Garnett.
- Known for thoughtful property presentation, waterfront & neighborhood expertise, and strong negotiation at the contract table.`;
  } else {
    voiceBlock = `Speaking as the Davis & Garnett Team (${mark.name} ${mark.license} & ${rachael.name} ${rachael.license}):
- Side-by-side co-founders at ${PORTAL_CONFIG.brokerageName} who give clients two hands-on advisors — honest advice, clear numbers, and steady communication from start to finish.`;
  }

  const hat = ROLE_HAT_CONFIG[roleHat] || ROLE_HAT_CONFIG.community_voice;

  return `${DAVIS_GARNETT_BRAND_DNA}

${voiceBlock}

Current Perspective / Role Hat (${hat.label}):
- ${hat.focus}
- Call to Action Style: ${hat.ctaStyle}`;
}

export interface SitemapLinkItem {
  title: string;
  url: string;
  type: string;
}

export async function buildLiveSitemapContext(topicHint = ''): Promise<{
  promptBlock: string;
  suggestedLinks: SitemapLinkItem[];
  existingTitlesCount: number;
}> {
  const base = PORTAL_CONFIG.siteUrl;
  const catalog: SitemapLinkItem[] = [
    { title: 'Mortgage Calculator', url: `${base}/tools/mortgage-calculator`, type: 'Calculator' },
    { title: 'Seller Net Proceeds Calculator', url: `${base}/tools/seller-net-proceeds`, type: 'Calculator' },
    { title: 'Commercial Cap Rate Calculator', url: `${base}/tools/cap-rate-calculator`, type: 'Calculator' },
    { title: 'Commercial Rent & NNN Calculator', url: `${base}/tools/commercial-rent-calculator`, type: 'Calculator' },
    { title: '1031 Exchange Deadline Calculator', url: `${base}/tools/1031-deadline-calculator`, type: 'Calculator' },
    { title: 'Residential Advisory', url: `${base}/residential`, type: 'Service' },
    { title: 'Commercial Advisory', url: `${base}/commercial`, type: 'Service' },
    { title: 'Search Tampa Bay MLS', url: `${base}/search-mls`, type: 'Listings' },
    { title: 'Davis & Garnett Portfolio', url: `${base}/properties`, type: 'Listings' },
    { title: 'Guided Neighborhood Tours', url: `${base}/tours`, type: 'Tours' },
    { title: 'Real Estate Glossary', url: `${base}/glossary`, type: 'Glossary' },
    { title: 'About Mark Davis', url: `${base}/about/mark-davis`, type: 'Advisor' },
    { title: 'About Rachael Garnett', url: `${base}/about/rachael-garnett`, type: 'Advisor' },
    { title: 'Contact Davis & Garnett', url: `${base}/contact`, type: 'Contact' },
  ];

  // Static knowledge & developments
  for (const d of DEVELOPMENTS.filter((x) => x.editorialStatus !== 'draft').slice(0, 20)) {
    catalog.push({ title: d.name, url: `${base}/developments/${d.slug}`, type: 'Development' });
  }
  for (const g of ALL_GUIDES_AND_QUESTIONS.filter((x) => x.status !== 'draft')) {
    catalog.push({ title: g.title, url: `${base}/knowledge-hub/${g.slug}`, type: 'Guide/Q&A' });
  }
  for (const a of AREAS.filter((x) => x.status !== 'draft')) {
    catalog.push({ title: a.name, url: `${base}/knowledge-hub/areas/${a.slug}`, type: 'Area' });
  }
  for (const e of EVENTS.filter((x) => x.status !== 'draft')) {
    catalog.push({ title: e.title, url: `${base}/knowledge-hub/events/${e.slug}`, type: 'Event' });
  }
  for (const art of ARTICLES.filter((x) => x.status !== 'draft')) {
    catalog.push({ title: art.title, url: `${base}/knowledge-hub/articles/${art.slug}`, type: 'Article' });
  }
  for (const hub of LIVE_TOPIC_HUBS) {
    catalog.push({ title: hub.title, url: `${base}/hub/${hub.slug}`, type: 'Topic Hub' });
  }
  for (const tour of LIVE_GUIDED_TOURS) {
    catalog.push({ title: tour.title, url: `${base}/tours/${tour.slug}`, type: 'Tour' });
  }
  for (const term of LIVE_GLOSSARY_TERMS) {
    catalog.push({ title: term.term, url: `${base}/glossary/${term.slug}`, type: 'Glossary' });
  }
  for (const mr of getLiveMarketReports()) {
    catalog.push({ title: mr.title, url: `${base}/market-reports/${mr.slug}`, type: 'Market Report' });
  }

  // Live Redis listings + CMS posts
  const [liveListings, cmsPosts] = await Promise.all([
    kv_getListings().catch(() => listingsData as any[]),
    kv_getCmsPosts().catch(() => []),
  ]);

  for (const l of (liveListings || []).slice(0, 25)) {
    if (!/sold|closed|inactive|draft/i.test(l.status || '') && l.slug) {
      catalog.push({
        title: `${l.title || l.streetAddress} (${l.city || 'Tampa Bay'})`,
        url: `${base}/listings/${l.slug}`,
        type: 'Active Listing',
      });
    }
  }
  for (const p of (cmsPosts || []).filter((c) => c.status === 'published').slice(0, 25)) {
    catalog.push({
      title: p.title,
      url: `${base}/insights/${p.slug}`,
      type: 'Published Insight',
    });
  }

  const tokens = topicHint
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const scored = catalog.map((item) => {
    const hay = `${item.title} ${item.url} ${item.type}`.toLowerCase();
    let score = item.type === 'Calculator' || item.type === 'Active Listing' ? 1 : 0;
    for (const tk of tokens) {
      if (hay.includes(tk)) score += 3;
    }
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const topRelevant = scored.slice(0, 12).map((s) => s.item);
  const recentExistingTitles = catalog
    .filter((c) => c.type === 'Article' || c.type === 'Guide/Q&A' || c.type === 'Published Insight')
    .slice(0, 15)
    .map((c) => `- ${c.title}`)
    .join('\n');

  const linkLines = topRelevant
    .map((l) => `- [${l.type}] ${l.title}: ${l.url}`)
    .join('\n');

  const promptBlock = `Live davisgarnettsells.com Sitemap Context (${catalog.length} live pages):
Relevant internal pages you should naturally link to (pick 2–4 that genuinely fit, using full URLs):
${linkLines}

Existing published article/guide titles (do NOT duplicate these):
${recentExistingTitles}`;

  return {
    promptBlock,
    suggestedLinks: topRelevant.slice(0, 6),
    existingTitlesCount: catalog.length,
  };
}

export async function getExistingContentInventory(): Promise<{
  guides: string[];
  articles: string[];
  events: string[];
  areas: string[];
  publishedInsights: string[];
  totalPages: number;
}> {
  const cmsPosts = await kv_getCmsPosts().catch(() => []);
  const guides = ALL_GUIDES_AND_QUESTIONS.filter((g) => g.status !== 'draft').map((g) => g.title);
  const articles = ARTICLES.filter((a) => a.status !== 'draft').map((a) => a.title);
  const events = EVENTS.filter((e) => e.status !== 'draft').map((e) => e.title);
  const areas = AREAS.filter((a) => a.status !== 'draft').map((a) => a.name);
  const publishedInsights = cmsPosts.filter((p) => p.status === 'published').map((p) => p.title);

  const totalPages =
    guides.length +
    articles.length +
    events.length +
    areas.length +
    publishedInsights.length +
    DEVELOPMENTS.length +
    LIVE_TOPIC_HUBS.length +
    LIVE_GUIDED_TOURS.length;

  return { guides, articles, events, areas, publishedInsights, totalPages };
}

