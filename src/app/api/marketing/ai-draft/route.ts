import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  buildBrandSystemInstruction,
  buildLiveSitemapContext,
  ROLE_HAT_CONFIG,
  type RoleHatKey,
  type SitemapLinkItem,
} from '@/lib/brandVoice';
import { generateGeminiJson, generateGeminiText, getGeminiStatus } from '@/lib/gemini';
import { PORTAL_CONFIG } from '@/lib/portalConfig';
import type { CmsContentType } from '@/types/cms';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 70);
}

function buildFallbackDraft(params: {
  mode: string;
  contentType: CmsContentType;
  topic: string;
  roughNotes: string;
  listing: any;
  agentVoice: string;
  roleHat: RoleHatKey;
  suggestedLinks: SitemapLinkItem[];
}) {
  const { mode, contentType, topic, roughNotes, listing, agentVoice, roleHat, suggestedLinks } = params;
  const mark = PORTAL_CONFIG.advisors.find((a) => a.key === 'mark')!;
  const rachael = PORTAL_CONFIG.advisors.find((a) => a.key === 'rachael')!;
  const hat = ROLE_HAT_CONFIG[roleHat] || ROLE_HAT_CONFIG.community_voice;

  const advisorHint = agentVoice.toLowerCase();
  const signatureLine =
    advisorHint.includes('mark') && !advisorHint.includes('rachael')
      ? `${mark.name} (${mark.license}) · ${mark.phone} · ${mark.email}`
      : advisorHint.includes('rachael') && !advisorHint.includes('mark')
      ? `${rachael.name} (${rachael.license}) · ${rachael.phone} · ${rachael.email}`
      : `Mark Davis (${mark.phone}) & Rachael Garnett (${rachael.phone}) · ${PORTAL_CONFIG.brandName}`;

  const typeLabelMap: Record<CmsContentType, string> = {
    guide: 'Local Guide',
    qa: 'Q&A',
    article: 'Market Update',
    event: 'Local Event',
    listing_spotlight: 'Listing Spotlight',
    featured_listing: 'Featured Listing',
  };

  let baseTitle = topic.trim() || 'Tampa Bay Real Estate Insight';
  let leadSummary = '';
  let bodySections = '';

  const relatedLinksMd = suggestedLinks
    .slice(0, 3)
    .map((l) => `- [${l.title}](${l.url})`)
    .join('\n');

  if (mode === 'listing' && listing) {
    const addr = listing.streetAddress || listing.title || 'Featured Tampa Bay Property';
    const city = [listing.city, listing.state].filter(Boolean).join(', ') || 'Tampa Bay, FL';
    const price = listing.askingPrice || listing.askingRent || 'Offered Now';
    baseTitle = `${addr} — ${listing.category === 'Commercial' ? 'Commercial Opportunity' : 'Featured Home'} in ${city}`;
    leadSummary = `${price} · ${listing.propertyType || listing.category || 'Property'} represented by ${agentVoice} at ${PORTAL_CONFIG.brandName}.`;
    bodySections = [
      `## Property Overview\n${listing.propertyDescription || `Discover ${addr} in ${city}, offered at ${price}. Reach out to ${agentVoice} for private tour availability and full property details.`}`,
      listing.locationDescription
        ? `## Location & Neighborhood\n${listing.locationDescription}`
        : `## Why Buyers & Investors Love This Location\nPositioned right in the heart of ${city}, offering convenient access to Tampa Bay dining, business corridors, and local amenities.`,
      relatedLinksMd ? `## Helpful Davis & Garnett Resources\n${relatedLinksMd}` : '',
      `## Schedule a Private Tour\nReach out directly to ${signatureLine}.`,
    ]
      .filter(Boolean)
      .join('\n\n');
  } else if (mode === 'rough_notes' && roughNotes.trim()) {
    const firstSentence = roughNotes.trim().split(/[.!?\n]/)[0] || 'Quick Client & Market Update';
    baseTitle = topic.trim() || firstSentence.slice(0, 62);
    leadSummary = `A practical ${hat.label.toLowerCase()} note from ${agentVoice} at ${PORTAL_CONFIG.brandName}.`;
    bodySections = [
      `## What We Are Seeing Right Now\n${roughNotes.trim()}`,
      `## Our Advice at Davis & Garnett\n${hat.focus}`,
      relatedLinksMd ? `## Explore More on DavisGarnettSells.com\n${relatedLinksMd}` : '',
      `## Questions? Let's Talk\n${signatureLine}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  } else {
    const cleanTopic = topic.trim() || 'Tampa Bay Buyer & Seller Tips for This Season';
    baseTitle = contentType === 'qa' && !cleanTopic.endsWith('?') ? `${cleanTopic}?` : cleanTopic;
    leadSummary = `Clear, down-to-earth guidance from ${agentVoice} (${typeLabelMap[contentType]} · ${hat.label}).`;
    bodySections = [
      `## Why This Matters Right Now\nWhen it comes to **${cleanTopic}**, starting with clear local numbers and honest communication makes every move smoother.`,
      `## What We Recommend at Davis & Garnett\n1. **Look at real neighborhood numbers:** Compare active homes or commercial spaces against what actually closed over the past 60–90 days.\n2. **Plan your financing & timeline early:** Review rate options, builder buydowns, or loan programs up front so you never feel rushed.\n3. **Lean on dual residential & commercial guidance:** ${hat.focus}`,
      relatedLinksMd ? `## Helpful Tools & Guides on Our Site\n${relatedLinksMd}` : '',
      `## Ready to Talk Through Your Options?\n${hat.ctaStyle} Reach us directly: ${signatureLine}.`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  const slug = slugify(baseTitle) || `dg-update-${Date.now()}`;
  const liveUrl = `${PORTAL_CONFIG.siteUrl}/insights/${slug}`;

  return {
    title: baseTitle,
    slug,
    excerpt: leadSummary.slice(0, 180),
    bodyMarkdown: bodySections,
    seoTitle: baseTitle.slice(0, 65),
    seoDescription: leadSummary.slice(0, 158),
    emailSubject: baseTitle,
    emailBody: `${leadSummary}\n\n${bodySections.replace(/## /g, '').slice(0, 750)}\n\n${signatureLine}`,
    social: {
      instagram: {
        caption: `${baseTitle}\n\n${leadSummary}\n\nSave this post or DM us "INFO" and we will send you the full details right away.`,
        hashtags: '#TampaBayRealEstate #DavisAndGarnett #AlignRightRealty #TampaHomes #TampaCommercial',
        firstComment: `Read the full guide here: ${liveUrl}`,
      },
      facebook: {
        caption: `${baseTitle}\n\n${leadSummary}\n\nHave a question about buying, selling, or investing around Tampa Bay? Drop a comment or message us anytime.`,
        hashtags: '#TampaBay #RealEstate #DavisAndGarnett',
        firstComment: `Full details & link: ${liveUrl}`,
      },
      linkedin: {
        caption: `${baseTitle}\n\n${leadSummary}\n\nAt Davis & Garnett (${PORTAL_CONFIG.brokerageName}), we help residential and commercial clients navigate Tampa Bay with clear numbers and steady communication.`,
        hashtags: '#TampaBay #CommercialRealEstate #ResidentialRealEstate #FloridaRealEstate',
        firstComment: `Read more: ${liveUrl}`,
      },
      google_business: {
        caption: `${baseTitle} — ${leadSummary} Contact ${agentVoice} at ${PORTAL_CONFIG.brokerageName} for local guidance.`,
        hashtags: '',
        firstComment: liveUrl,
      },
      nextdoor: {
        caption: `Neighbors — ${baseTitle}. ${leadSummary} Happy to answer any local neighborhood questions if you are thinking about a move this year!`,
        hashtags: '',
        firstComment: liveUrl,
      },
    },
  };
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const mode = String(body.mode || 'topic');
    const contentType: CmsContentType = body.contentType || 'article';
    const topic = String(body.topic || '');
    const roughNotes = String(body.roughNotes || '');
    const listing = body.listing || null;
    const tone = String(body.tone || 'Warm, honest, practical, and easy to understand');
    const agentVoice = String(body.agentVoice || 'Mark Davis & Rachael Garnett');
    const roleHat: RoleHatKey =
      body.roleHat && body.roleHat in ROLE_HAT_CONFIG ? body.roleHat : 'community_voice';
    const includeLiveTrends = body.includeLiveTrends !== false;

    const topicHint = [topic, roughNotes, listing?.title, listing?.city, roleHat].filter(Boolean).join(' ');
    const [sitemapCtx, geminiStatus] = await Promise.all([
      buildLiveSitemapContext(topicHint),
      Promise.resolve(getGeminiStatus()),
    ]);
    const systemInstruction = buildBrandSystemInstruction(agentVoice, roleHat);

    let liveResearchBrief = '';
    let liveResearchUsed = false;
    let researchSources: Array<{ title: string; url: string }> = [];

    if (geminiStatus.configured && includeLiveTrends) {
      const todayStr = new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
      const researchRes = await generateGeminiText(
        `Today is ${todayStr}. Briefly summarize current, accurate, newsworthy facts (3–5 concise bullet points) relevant to Tampa Bay, Florida real estate for this request:
Topic: ${topic || roughNotes || listing?.title || 'Tampa Bay market update'}
Role Perspective: ${ROLE_HAT_CONFIG[roleHat].label}
Include current U.S./Florida mortgage rate context, active Florida buyer/loan or housing programs (if relevant), or local Tampa Bay housing/commercial trends. Keep it factual and concise.`,
        systemInstruction,
        { useGoogleSearch: true }
      );
      if (researchRes.ok && researchRes.text) {
        liveResearchBrief = researchRes.text;
        liveResearchUsed = true;
        researchSources = researchRes.sources || [];
      }
    }

    const promptText = `Write a complete marketing package in the exact voice described in your system instructions.
Content Type: ${contentType}
Role / Perspective: ${ROLE_HAT_CONFIG[roleHat].label}
Mode: ${mode}
Topic: ${topic}
Rough Notes: ${roughNotes}
Listing JSON: ${listing ? JSON.stringify({ title: listing.title, address: listing.streetAddress, city: listing.city, price: listing.askingPrice || listing.askingRent, category: listing.category, type: listing.propertyType }) : 'None'}
Tone: ${tone}

${liveResearchBrief ? `Live Market & News Context (use naturally where helpful):\n${liveResearchBrief}\n` : ''}
${sitemapCtx.promptBlock}

Weave 2–4 relevant full URLs from the sitemap above naturally into bodyMarkdown (as markdown links) and reference them where helpful in the email or social link-comment.

Return ONLY valid JSON with exact keys:
{
  "title": "...",
  "excerpt": "...",
  "bodyMarkdown": "## Section\\n...",
  "seoTitle": "<=65 chars",
  "seoDescription": "<=158 chars",
  "emailSubject": "...",
  "emailBody": "...",
  "social": {
    "instagram": { "caption": "...", "hashtags": "...", "firstComment": "..." },
    "facebook": { "caption": "...", "hashtags": "...", "firstComment": "..." },
    "linkedin": { "caption": "...", "hashtags": "...", "firstComment": "..." },
    "google_business": { "caption": "...", "hashtags": "", "firstComment": "..." },
    "nextdoor": { "caption": "...", "hashtags": "", "firstComment": "..." }
  }
}`;

    if (geminiStatus.configured) {
      const gRes = await generateGeminiJson<Record<string, any>>(promptText, systemInstruction);
      if (gRes.ok && gRes.data) {
        return NextResponse.json(
          {
            draft: {
              ...gRes.data,
              slug: slugify(gRes.data.title || topic || 'dg-post'),
            },
            provider: 'gemini',
            model: gRes.model,
            suggestedLinks: sitemapCtx.suggestedLinks,
            liveResearchUsed,
            researchSources,
          },
          { status: 200 }
        );
      }
    }

    const openaiKey = process.env.OPENAI_API_KEY;
    if (openaiKey) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: promptText },
            ],
          }),
        });
        if (res.ok) {
          const oData = await res.json();
          const rawText = oData?.choices?.[0]?.message?.content;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            return NextResponse.json(
              {
                draft: {
                  ...parsed,
                  slug: slugify(parsed.title || topic || 'dg-post'),
                },
                provider: 'openai',
                suggestedLinks: sitemapCtx.suggestedLinks,
                liveResearchUsed,
                researchSources,
              },
              { status: 200 }
            );
          }
        }
      } catch (e) {
        console.warn('OpenAI draft fallback triggered:', e);
      }
    }

    const fallback = buildFallbackDraft({
      mode,
      contentType,
      topic,
      roughNotes,
      listing,
      agentVoice,
      roleHat,
      suggestedLinks: sitemapCtx.suggestedLinks,
    });
    return NextResponse.json(
      {
        draft: fallback,
        provider: 'template',
        suggestedLinks: sitemapCtx.suggestedLinks,
        liveResearchUsed: false,
        researchSources: [],
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('POST /api/marketing/ai-draft error:', err);
    return NextResponse.json({ error: 'Failed to generate AI draft' }, { status: 500 });
  }
}
