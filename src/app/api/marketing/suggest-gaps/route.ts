import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  buildBrandSystemInstruction,
  buildLiveSitemapContext,
  getExistingContentInventory,
  type RoleHatKey,
} from '@/lib/brandVoice';
import { generateGeminiJson, generateGeminiText, getGeminiStatus } from '@/lib/gemini';

export interface ContentGapSuggestion {
  title: string;
  contentType: 'article' | 'guide' | 'qa' | 'event';
  roleHat: RoleHatKey;
  whyGap: string;
  targetKeywords: string;
  suggestedInternalLink?: string;
}

const FALLBACK_GAP_IDEAS: ContentGapSuggestion[] = [
  {
    title: 'What Florida Homeowners Should Know About Roof Age & 4-Point Insurance Inspections',
    contentType: 'qa',
    roleHat: 'buyers_agent',
    whyGap: 'Answers one of the #1 questions buyers & sellers ask in Tampa Bay before writing an offer or listing.',
    targetKeywords: 'Tampa Bay 4 point inspection, Florida roof age insurance',
  },
  {
    title: 'How Homestead Exemption & Save Our Homes Portability Work When Moving Within Florida',
    contentType: 'guide',
    roleHat: 'listing_agent',
    whyGap: 'Helps move-up and downsizing Tampa Bay homeowners calculate real tax savings before they sell.',
    targetKeywords: 'Florida homestead portability, Tampa property tax savings',
  },
  {
    title: 'Tampa Bay Buyer Financing Update: Comparing 2-1 Rate Buydowns vs. Permanent Rate Drops',
    contentType: 'article',
    roleHat: 'buyers_agent',
    whyGap: 'Timely breakdown of how sellers and builders are using rate buydowns right now.',
    targetKeywords: 'Tampa mortgage rate buydown, Florida buyer financing options',
  },
  {
    title: 'What Should Business Owners Check Before Signing a Retail or Warehouse NNN Lease in Tampa?',
    contentType: 'qa',
    roleHat: 'commercial_investor',
    whyGap: 'Showcases Davis & Garnett commercial advisory expertise alongside residential services.',
    targetKeywords: 'Tampa NNN lease guide, commercial lease checklist Florida',
  },
  {
    title: 'Carrollwood & Lutz Weekend Open House & Neighborhood Coffee Tour',
    contentType: 'event',
    roleHat: 'open_house_sales',
    whyGap: 'Drives local foot traffic and community engagement around active Northwest Tampa listings.',
    targetKeywords: 'Carrollwood open house, Lutz weekend home tour',
  },
  {
    title: 'Living Near the Water in St. Pete & South Tampa: Seawalls, Boat Lifts & Flood Zones Explained',
    contentType: 'guide',
    roleHat: 'community_voice',
    whyGap: 'Practical coastal checklist that complements Davis & Garnett luxury waterfront listings.',
    targetKeywords: 'St Petersburg waterfront home guide, Tampa Bay seawall inspection',
  },
  {
    title: 'How to Prepare Your Tampa Bay Home for Professional Photos & Weekend Showings in 7 Days',
    contentType: 'guide',
    roleHat: 'listing_agent',
    whyGap: 'Actionable pre-listing checklist that positions Rachael & Mark as hands-on listing advisors.',
    targetKeywords: 'how to prep home for sale Tampa, home staging checklist Florida',
  },
  {
    title: 'First-Time Buyer Checklist: Florida Hometown Heroes & Down-Payment Programs',
    contentType: 'article',
    roleHat: 'buyers_agent',
    whyGap: 'Captures local first-time buyers searching for current Florida housing assistance programs.',
    targetKeywords: 'Florida Hometown Heroes program, Tampa first time homebuyer assistance',
  },
];

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const filterType = (body.filterType || 'all') as 'all' | 'article' | 'guide' | 'qa' | 'event';
    const focusArea = String(body.focusArea || '').trim();
    const agentVoice = String(body.agentVoice || 'Mark Davis & Rachael Garnett');

    const [inventory, sitemapCtx] = await Promise.all([
      getExistingContentInventory(),
      buildLiveSitemapContext(focusArea),
    ]);

    const { configured } = getGeminiStatus();
    const systemInstruction = buildBrandSystemInstruction(agentVoice, 'community_voice');

    if (configured) {
      const todayStr = new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });

      const trendRes = await generateGeminiText(
        `Today is ${todayStr}. List 4 timely local/national real estate topics Tampa Bay homeowners, buyers, or commercial owners are searching right now (interest rates, loan/housing programs, insurance/HOA updates, seasonal open houses/community events). Focus area: ${focusArea || 'Tampa Bay & Central Florida'}. Keep it concise.`,
        systemInstruction,
        { useGoogleSearch: true }
      );

      const prompt = `Audit Davis & Garnett's existing davisgarnettsells.com content inventory below and suggest 6 NEW, non-duplicate ${
        filterType === 'all' ? 'articles, guides, Q&As/FAQs, and local events' : `${filterType} ideas`
      } that fill real content gaps.
${focusArea ? `Focus area / niche requested by agent: ${focusArea}` : ''}
${trendRes.ok && trendRes.text ? `\nLive Market & Community Trends Today:\n${trendRes.text}\n` : ''}

Existing Guides & Q&As (${inventory.guides.length}):
${inventory.guides.slice(0, 30).map((t) => `- ${t}`).join('\n')}

Existing Articles (${inventory.articles.length}):
${inventory.articles.slice(0, 20).map((t) => `- ${t}`).join('\n')}

Existing Events (${inventory.events.length}):
${inventory.events.slice(0, 15).map((t) => `- ${t}`).join('\n')}

Existing Areas & Published Insights:
${[...inventory.areas, ...inventory.publishedInsights].slice(0, 25).map((t) => `- ${t}`).join('\n')}

Relevant Sitemap Links to pair with:
${sitemapCtx.suggestedLinks.map((l) => `- ${l.title}: ${l.url}`).join('\n')}

Return ONLY valid JSON:
{
  "suggestions": [
    {
      "title": "...",
      "contentType": "article" | "guide" | "qa" | "event",
      "roleHat": "community_voice" | "listing_agent" | "buyers_agent" | "commercial_investor" | "open_house_sales",
      "whyGap": "1 short sentence explaining why this fills a gap on davisgarnettsells.com",
      "targetKeywords": "2-3 comma-separated search phrases",
      "suggestedInternalLink": "matching URL from sitemap above"
    }
  ]
}`;

      const gRes = await generateGeminiJson<{ suggestions: ContentGapSuggestion[] }>(
        prompt,
        systemInstruction
      );
      if (gRes.ok && Array.isArray(gRes.data?.suggestions) && gRes.data.suggestions.length > 0) {
        const filtered =
          filterType === 'all'
            ? gRes.data.suggestions
            : gRes.data.suggestions.filter((s) => s.contentType === filterType);
        return NextResponse.json(
          {
            suggestions: (filtered.length > 0 ? filtered : gRes.data.suggestions).slice(0, 6),
            existingCount: inventory.totalPages,
            provider: 'gemini',
            model: gRes.model,
          },
          { status: 200 }
        );
      }
    }

    // Smart deduplicated fallback when GEMINI_API_KEY is not set locally
    const existingLower = [
      ...inventory.guides,
      ...inventory.articles,
      ...inventory.events,
      ...inventory.publishedInsights,
    ]
      .join(' ')
      .toLowerCase();

    let pool = FALLBACK_GAP_IDEAS.filter(
      (idea) => !existingLower.includes(idea.title.toLowerCase().slice(0, 28))
    );
    if (filterType !== 'all') {
      pool = pool.filter((idea) => idea.contentType === filterType);
    }
    if (focusArea) {
      pool = pool.map((idea) => ({
        ...idea,
        title: idea.title.includes(focusArea) ? idea.title : `${idea.title} (${focusArea})`,
      }));
    }

    return NextResponse.json(
      {
        suggestions: pool.slice(0, 6).map((s, idx) => ({
          ...s,
          suggestedInternalLink: sitemapCtx.suggestedLinks[idx % Math.max(1, sitemapCtx.suggestedLinks.length)]?.url,
        })),
        existingCount: inventory.totalPages,
        provider: 'template',
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('POST /api/marketing/suggest-gaps error:', err);
    return NextResponse.json({ error: 'Failed to suggest content gaps' }, { status: 500 });
  }
}

