import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { generateGeminiJson, generateGeminiText, getGeminiStatus } from '@/lib/gemini';

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim();
  if (!h) return true;
  if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function detectPlatform(url: string): string {
  const u = url.toLowerCase();
  if (u.includes('loopnet.com')) return 'LoopNet';
  if (u.includes('crexi.com')) return 'Crexi';
  if (u.includes('realtor.com')) return 'Realtor.com';
  if (u.includes('redfin.com')) return 'Redfin';
  if (u.includes('zillow.com')) return 'Zillow';
  if (u.includes('homes.com')) return 'Homes.com';
  if (u.includes('alignright')) return 'Align Right';
  return 'Web Link';
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function parseHtmlMetadata(html: string) {
  const jsonLds: any[] = [];
  const ldRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (Array.isArray(parsed)) jsonLds.push(...parsed);
      else jsonLds.push(parsed);
    } catch {
      // ignore malformed ld+json
    }
  }

  const getMeta = (prop: string) => {
    const r = new RegExp(
      `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`,
      'i'
    );
    const rRev = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
      'i'
    );
    const m = html.match(r) || html.match(rRev);
    return m ? decodeHtmlEntities(m[1].trim()) : '';
  };

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()) : '';
  const ogTitle = getMeta('og:title');
  const ogDesc = getMeta('og:description') || getMeta('description');
  const ogImage = getMeta('og:image');

  const photos = new Set<string>();
  if (ogImage && ogImage.startsWith('http')) photos.add(ogImage);
  for (const ld of jsonLds) {
    const imgs = ld?.photo || ld?.image;
    if (typeof imgs === 'string' && imgs.startsWith('http')) photos.add(imgs);
    if (Array.isArray(imgs)) {
      for (const item of imgs) {
        const u = typeof item === 'string' ? item : item?.url;
        if (typeof u === 'string' && u.startsWith('http')) photos.add(u);
      }
    }
  }

  const plainText = decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
  ).slice(0, 8000);

  return {
    pageTitle,
    ogTitle,
    ogDesc,
    jsonLds: jsonLds.slice(0, 5),
    photos: Array.from(photos).slice(0, 12),
    plainText,
  };
}

function regexExtractFromText(rawText: string, sourceUrl = '') {
  const mlsMatch = rawText.match(/(?:MLS\s*(?:#|ID|No\.?)?:?\s*)([A-Z]{0,3}\d{5,9})/i);
  const priceMatch = rawText.match(/\$[0-9]{1,3}(?:,[0-9]{3})+(?:\.\d{2})?/);
  const bedsMatch = rawText.match(/(\d+(?:\.\d+)?)\s*(?:bed(?:room)?s?|bd\b)/i);
  const bathsMatch = rawText.match(/(\d+(?:\.\d+)?)\s*(?:bath(?:room)?s?|ba\b)/i);
  const sqftMatch = rawText.match(/([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{3,6})\s*(?:sq\.?\s*ft\.?|sqft|sf\b)/i);
  const yearMatch = rawText.match(/(?:year\s*built|built\s*(?:in)?):?\s*(19\d{2}|20[0-3]\d)/i);
  const zipMatch = rawText.match(/\b(3\d{4})\b/);
  const isCommercial =
    /\b(cap\s*rate|noi|nnn|triple\s*net|commercial|retail|industrial|warehouse|office\s*building|lease\s*rate)\b/i.test(
      rawText
    );
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const firstLine = lines[0]?.slice(0, 100) || '';

  return {
    category: isCommercial ? 'Commercial' : 'Residential',
    title: firstLine || 'Imported Listing',
    mlsId: mlsMatch?.[1] || '',
    propertyType: isCommercial ? 'Commercial' : 'Single Family',
    transactionType: /\bfor\s*lease\b/i.test(rawText) ? 'For Lease' : 'For Sale',
    streetAddress: firstLine.includes(',') ? firstLine.split(',')[0].trim() : firstLine,
    city: '',
    state: 'FL',
    zip: zipMatch?.[1] || '',
    county: '',
    askingPrice: priceMatch?.[0] || '',
    askingRent: '',
    bedrooms: bedsMatch?.[1] || '',
    bathrooms: bathsMatch?.[1] || '',
    sqFt: !isCommercial ? sqftMatch?.[1] || '' : '',
    buildingSizeSqFt: isCommercial ? sqftMatch?.[1] || '' : '',
    availableSpaceSqFt: '',
    lotSize: '',
    yearBuilt: yearMatch?.[1] || '',
    hoaFee: '',
    zoning: '',
    capRate: '',
    noi: '',
    leaseType: '',
    highlights: [],
    propertyDescription: rawText.trim().slice(0, 1200),
    locationDescription: '',
    sourceUrl,
    sourcePlatform: sourceUrl ? detectPlatform(sourceUrl) : 'MLS Sheet / Pasted Text',
    photos: [],
  };
}

async function structureFactsWithGemini(sourceSummary: string, sourceUrl = '', photos: string[] = []) {
  const prompt = `Extract ONLY factual real estate listing fields explicitly stated in the source below.

STRICT RULES:
- NEVER invent, guess, or extrapolate missing fields (leave missing strings as "" and missing arrays as []).
- Keep all numbers, prices, MLS #, addresses, and specs 100% faithful to the source.
- Write a clean factual "propertyDescription" summarizing ONLY what is in the source.

SOURCE:
${sourceSummary}

Return ONLY valid JSON:
{
  "category": "Residential" | "Commercial" | "Land",
  "title": "",
  "mlsId": "",
  "propertyType": "",
  "transactionType": "For Sale" | "For Lease" | "For Rent" | "For Sale or Lease",
  "streetAddress": "",
  "city": "",
  "state": "FL",
  "zip": "",
  "county": "",
  "askingPrice": "",
  "askingRent": "",
  "bedrooms": "",
  "bathrooms": "",
  "sqFt": "",
  "buildingSizeSqFt": "",
  "availableSpaceSqFt": "",
  "lotSize": "",
  "yearBuilt": "",
  "hoaFee": "",
  "zoning": "",
  "capRate": "",
  "noi": "",
  "leaseType": "",
  "highlights": [],
  "propertyDescription": "",
  "locationDescription": ""
}`;

  const res = await generateGeminiJson<Record<string, any>>(
    prompt,
    'You are a strict real estate data parser. Extract only explicitly stated facts; never fabricate.'
  );
  if (!res.ok || !res.data) return null;

  return {
    ...res.data,
    category:
      res.data.category === 'Commercial' || res.data.category === 'Land'
        ? res.data.category
        : 'Residential',
    sourceUrl,
    sourcePlatform: sourceUrl ? detectPlatform(sourceUrl) : 'MLS Sheet / Pasted Text',
    photos,
  };
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const rawText = String(body?.rawText || '').trim();
    const url = String(body?.url || '').trim();

    if (rawText) {
      if (rawText.length < 20) {
        return NextResponse.json(
          { error: 'Please paste at least a couple lines of listing details or MLS remarks.' },
          { status: 400 }
        );
      }

      if (getGeminiStatus().configured) {
        const structured = await structureFactsWithGemini(rawText.slice(0, 12000), url, []);
        if (structured) {
          return NextResponse.json({ ok: true, extracted: structured, mode: 'gemini_text' });
        }
      }

      return NextResponse.json({
        ok: true,
        extracted: regexExtractFromText(rawText, url),
        mode: 'regex_text',
      });
    }

    if (!url) {
      return NextResponse.json(
        { error: 'Provide either a listing URL or pasted MLS / property text.' },
        { status: 400 }
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return NextResponse.json({ error: 'Please enter a valid https:// listing URL.' }, { status: 400 });
    }

    if (
      (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') ||
      isPrivateOrBlockedHost(parsedUrl.hostname)
    ) {
      return NextResponse.json({ error: 'Invalid or restricted URL host.' }, { status: 400 });
    }

    // One polite HTTP fetch (never bypasses CAPTCHA / anti-bot gates)
    let fetchedHtml = '';
    try {
      const fetchRes = await fetch(parsedUrl.toString(), {
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'DavisGarnettPortal/1.0',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (fetchRes.ok) {
        const bodyText = await fetchRes.text();
        const looksGated =
          /captcha|cf-turnstile|verify you are human|access denied|robot check/i.test(
            bodyText.slice(0, 4000)
          );
        if (!looksGated) {
          fetchedHtml = bodyText;
        }
      }
    } catch {
      // handled below
    }

    if (fetchedHtml) {
      const meta = parseHtmlMetadata(fetchedHtml);
      const summary = [
        `URL: ${url}`,
        meta.pageTitle ? `Page Title: ${meta.pageTitle}` : '',
        meta.ogTitle ? `OG Title: ${meta.ogTitle}` : '',
        meta.ogDesc ? `OG Description: ${meta.ogDesc}` : '',
        meta.jsonLds.length > 0 ? `JSON-LD: ${JSON.stringify(meta.jsonLds)}` : '',
        meta.plainText ? `Page Text: ${meta.plainText}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      if (getGeminiStatus().configured) {
        const structured = await structureFactsWithGemini(summary, url, meta.photos);
        if (structured) {
          return NextResponse.json({ ok: true, extracted: structured, mode: 'url_html_gemini' });
        }
      }

      const firstLd = meta.jsonLds.find((l) => l?.address) || meta.jsonLds[0] || {};
      return NextResponse.json({
        ok: true,
        extracted: {
          ...regexExtractFromText(`${meta.ogTitle}\n${meta.ogDesc}\n${meta.plainText}`, url),
          title: meta.ogTitle || meta.pageTitle || firstLd?.name || 'Imported Web Listing',
          streetAddress: firstLd?.address?.streetAddress || '',
          city: firstLd?.address?.addressLocality || '',
          state: firstLd?.address?.addressRegion || 'FL',
          zip: firstLd?.address?.postalCode || '',
          propertyDescription: meta.ogDesc || firstLd?.description || '',
          photos: meta.photos,
        },
        mode: 'url_html_direct',
      });
    }

    // If direct fetch was blocked by the remote site, check if Gemini Google Search has indexed public details
    if (getGeminiStatus().configured) {
      const searchRes = await generateGeminiText(
        `Look up publicly indexed property facts for this exact listing URL: ${url}.
Return ONLY valid JSON with verified facts actually found in public search snippets (leave unknown fields as "").
Schema: {"category":"Residential","title":"","mlsId":"","propertyType":"","transactionType":"For Sale","streetAddress":"","city":"","state":"FL","zip":"","askingPrice":"","askingRent":"","bedrooms":"","bathrooms":"","sqFt":"","buildingSizeSqFt":"","lotSize":"","yearBuilt":"","propertyDescription":"","highlights":[]}`,
        'Return only verified public facts from search results. If unavailable or gated, return {"unavailable":true}.',
        { useGoogleSearch: true }
      );
      if (searchRes.ok && searchRes.text) {
        try {
          const cleaned = searchRes.text
            .trim()
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const obj = JSON.parse(cleaned);
          if (obj && !obj.unavailable && (obj.streetAddress || obj.title)) {
            return NextResponse.json({
              ok: true,
              extracted: {
                ...obj,
                sourceUrl: url,
                sourcePlatform: detectPlatform(url),
                photos: [],
              },
              mode: 'url_search_fallback',
            });
          }
        } catch {
          // fall through to clean 422 message
        }
      }
    }

    return NextResponse.json(
      {
        blockedBySite: true,
        error:
          'That listing site blocks automatic link reading. Switch to the "Paste MLS Sheet / Text" tab — copy and paste the listing details and we will fill every field instantly!',
      },
      { status: 422 }
    );
  } catch (err) {
    console.error('POST /api/listings/import-url error:', err);
    return NextResponse.json({ error: 'Unable to import from URL' }, { status: 500 });
  }
}

