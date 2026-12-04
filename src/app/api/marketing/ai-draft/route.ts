import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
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
}) {
  const { mode, contentType, topic, roughNotes, listing, agentVoice } = params;
  const mark = PORTAL_CONFIG.advisors.find((a) => a.key === 'mark')!;
  const rachael = PORTAL_CONFIG.advisors.find((a) => a.key === 'rachael')!;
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
        : `## Why Buyers & Investors Love This Location\nPositioned right in the heart of ${city}, offering convenient access to Tampa Bay dining, business corridors, and top lifestyle amenities.`,
      `## Schedule a Private Tour or Request Details\nHave questions about ${addr} or want to walk the property in person? Reply directly or reach ${agentVoice} at ${PORTAL_CONFIG.supportEmail}.`,
    ].join('\n\n');
  } else if (mode === 'rough_notes' && roughNotes.trim()) {
    const firstSentence = roughNotes.trim().split(/[.!?\n]/)[0] || 'Quick Client & Market Update';
    baseTitle = topic.trim() || firstSentence.slice(0, 62);
    leadSummary = `A quick, practical update from ${agentVoice} at ${PORTAL_CONFIG.brandName} for Tampa Bay buyers, sellers, and business owners.`;
    bodySections = [
      `## Key Takeaway\n${roughNotes.trim()}`,
      `## What This Means for You\nWhether you are planning a move this season or keeping an eye on local Tampa Bay property values, having clear numbers and local guidance makes every decision easier.`,
      `## Questions? Let's Talk\nReach out anytime to ${agentVoice} (${mark.phone} · ${rachael.phone}) for a quick, no-pressure conversation.`,
    ].join('\n\n');
  } else {
    const cleanTopic = topic.trim() || 'Tampa Bay Buyer & Seller Tips for This Season';
    baseTitle = contentType === 'qa' && !cleanTopic.endsWith('?') ? `${cleanTopic}?` : cleanTopic;
    leadSummary = `Clear, practical answers from ${agentVoice} at ${PORTAL_CONFIG.brandName} (${typeLabelMap[contentType]}).`;
    bodySections = [
      `## What Clients Are Asking Right Now\nWhen it comes to **${cleanTopic}**, the best move is starting with clear local numbers and a step-by-step plan before making any big decisions.`,
      `## 3 Practical Steps to Keep in Mind\n1. **Look at recent neighborhood activity:** Compare active homes or commercial spaces against what actually closed in the past 60–90 days.\n2. **Line up your timeline early:** Know your ideal move date, inspection window, and financing readiness up front.\n3. **Lean on a local advisor:** Every street, HOA, flood zone, and commercial corridor in Tampa Bay has its own details.`,
      `## Ready to Talk Through Your Options?\nContact ${agentVoice} at ${PORTAL_CONFIG.brandName} anytime — Mark Davis (${mark.phone}) or Rachael Garnett (${rachael.phone}).`,
    ].join('\n\n');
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
    emailBody: `${leadSummary}\n\n${bodySections.replace(/## /g, '').slice(0, 750)}\n\nRead the full update or reach out anytime.`,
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
        caption: `${baseTitle}\n\n${leadSummary}\n\nAt Davis & Garnett (Align Right Realty Carrollwood), we help residential and commercial clients navigate Tampa Bay with clear numbers and steady communication.`,
        hashtags: '#TampaBay #CommercialRealEstate #ResidentialRealEstate #FloridaRealEstate',
        firstComment: `Read more: ${liveUrl}`,
      },
      google_business: {
        caption: `${baseTitle} — ${leadSummary} Call or visit Davis & Garnett at Align Right Realty Carrollwood for local guidance.`,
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
    const tone = String(body.tone || 'Warm, clear, and trustworthy');
    const agentVoice = String(body.agentVoice || 'Mark Davis & Rachael Garnett');

    const promptText = `You are writing real estate marketing content for ${agentVoice} at Davis & Garnett (Align Right Realty Carrollwood, Tampa Bay, FL).
Write in plain, friendly, easy-to-read English (zero confusing jargon).
Content Type: ${contentType}
Mode: ${mode}
Topic: ${topic}
Rough Notes: ${roughNotes}
Listing JSON: ${listing ? JSON.stringify({ title: listing.title, address: listing.streetAddress, city: listing.city, price: listing.askingPrice || listing.askingRent, category: listing.category, type: listing.propertyType }) : 'None'}
Tone: ${tone}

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

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptText }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );
        if (res.ok) {
          const gData = await res.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            return NextResponse.json(
              {
                draft: {
                  ...parsed,
                  slug: slugify(parsed.title || topic || 'dg-post'),
                },
                provider: 'gemini',
              },
              { status: 200 }
            );
          }
        }
      } catch (e) {
        console.warn('Gemini draft fallback triggered:', e);
      }
    }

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
            messages: [{ role: 'user', content: promptText }],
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
    });
    return NextResponse.json({ draft: fallback, provider: 'template' }, { status: 200 });
  } catch (err) {
    console.error('POST /api/marketing/ai-draft error:', err);
    return NextResponse.json({ error: 'Failed to generate AI draft' }, { status: 500 });
  }
}

