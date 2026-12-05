import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { generateGeminiText, getGeminiStatus } from '@/lib/gemini';
import { kv_getListings } from '@/lib/kv';

export interface MlsScanCandidate {
  mlsId?: string;
  category: 'Residential' | 'Commercial' | 'Land';
  title: string;
  streetAddress: string;
  city: string;
  state: string;
  zip: string;
  askingPrice?: string;
  askingRent?: string;
  bedrooms?: string;
  bathrooms?: string;
  sqFt?: string;
  buildingSizeSqFt?: string;
  lotSize?: string;
  yearBuilt?: string;
  propertyType?: string;
  transactionType?: string;
  status?: string;
  propertyDescription?: string;
  sourcePlatform?: string;
  sourceUrl?: string;
  photos?: string[];
  alreadyInPortal?: boolean;
  existingListingId?: string;
}

function normalizeStr(v?: string): string {
  return String(v || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function findExistingMatch(
  existing: any[],
  mlsId?: string,
  streetAddress?: string
): any | undefined {
  const normMls = normalizeStr(mlsId);
  const normAddr = normalizeStr(streetAddress);
  return existing.find((l: any) => {
    if (normMls && normalizeStr(l.mlsId) === normMls) return true;
    if (
      normAddr &&
      normAddr.length >= 6 &&
      (normalizeStr(l.streetAddress) === normAddr || normalizeStr(l.address) === normAddr)
    ) {
      return true;
    }
    return false;
  });
}

function extractJsonArray(raw: string): any[] {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  const slice = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  const parsed = JSON.parse(slice);
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.candidates)) return parsed.candidates;
  return [];
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === 'mls_lookup' ? 'mls_lookup' : 'agent_scan';
    const agentQuery = String(
      body?.agentQuery || 'Mark Davis OR Rachael Garnett Align Right Realty Tampa Bay Florida'
    ).trim();
    const mlsId = String(body?.mlsId || '').trim();
    const addressHint = String(body?.addressHint || '').trim();

    if (mode === 'mls_lookup' && !mlsId) {
      return NextResponse.json({ error: 'Please enter an MLS number to look up.' }, { status: 400 });
    }

    const existingListings = await kv_getListings();

    if (mode === 'mls_lookup') {
      const existingMatch = findExistingMatch(existingListings, mlsId, addressHint);
      if (existingMatch) {
        return NextResponse.json(
          {
            ok: true,
            alreadyExists: {
              id: existingMatch.id,
              title: existingMatch.title || existingMatch.streetAddress || mlsId,
              mlsId: existingMatch.mlsId,
              status: existingMatch.status,
            },
            candidates: [],
            sources: [],
          },
          { status: 200 }
        );
      }
    }

    if (!getGeminiStatus().configured) {
      return NextResponse.json(
        {
          error:
            'Gemini AI search is not connected in this environment yet (GEMINI_API_KEY). You can still import any listing immediately using the "Paste MLS Sheet / Text" tab!',
        },
        { status: 503 }
      );
    }

    const searchTask =
      mode === 'mls_lookup'
        ? `Search publicly syndicated real estate websites (Realtor.com, Redfin, Zillow, Homes.com, LoopNet, Crexi, Align Right Realty) for Stellar MLS / Florida MLS listing number "${mlsId}"${
            addressHint ? ` near "${addressHint}"` : ''
          }.`
        : `Search publicly syndicated real estate websites (Realtor.com, Redfin, Zillow, Homes.com, LoopNet, Crexi, Align Right Realty) for active or recent property listings represented by: "${agentQuery}".`;

    const prompt = `${searchTask}

STRICT ANTI-FABRICATION RULES:
- Return ONLY real property listings actually present in the Google Search results.
- NEVER invent, guess, or fabricate an MLS number, address, price, spec, or URL.
- If a field is not explicitly shown in the search results, leave it as "" (empty string).
- If no verified listings are found in the search results, return [].

Return ONLY a valid JSON array (no markdown outside JSON) matching this schema:
[
  {
    "mlsId": "",
    "category": "Residential" | "Commercial" | "Land",
    "title": "Street address or property title",
    "streetAddress": "",
    "city": "",
    "state": "FL",
    "zip": "",
    "askingPrice": "",
    "askingRent": "",
    "bedrooms": "",
    "bathrooms": "",
    "sqFt": "",
    "buildingSizeSqFt": "",
    "lotSize": "",
    "yearBuilt": "",
    "propertyType": "",
    "transactionType": "For Sale" | "For Lease" | "For Rent",
    "status": "Active",
    "propertyDescription": "",
    "sourcePlatform": "Realtor.com" | "Redfin" | "Zillow" | "LoopNet" | "Crexi" | "Web",
    "sourceUrl": "https://...",
    "photos": []
  }
]`;

    const res = await generateGeminiText(
      prompt,
      'You are a strict real estate research assistant. You only report verified public MLS syndication facts found via Google Search. You never invent listings or specs.',
      { useGoogleSearch: true }
    );

    if (!res.ok || !res.text) {
      return NextResponse.json(
        { error: res.error || 'Unable to complete MLS syndication scan right now.' },
        { status: 502 }
      );
    }

    let rawCandidates: any[] = [];
    try {
      rawCandidates = extractJsonArray(res.text);
    } catch {
      rawCandidates = [];
    }

    const candidates: MlsScanCandidate[] = rawCandidates
      .filter((c) => c && (c.streetAddress || c.title || c.mlsId))
      .slice(0, 12)
      .map((c) => {
        const match = findExistingMatch(existingListings, c.mlsId, c.streetAddress || c.title);
        const cat =
          c.category === 'Commercial' || c.category === 'Land' ? c.category : 'Residential';
        return {
          mlsId: String(c.mlsId || (mode === 'mls_lookup' ? mlsId : '')).trim(),
          category: cat,
          title: String(c.title || c.streetAddress || 'Imported Listing').trim(),
          streetAddress: String(c.streetAddress || '').trim(),
          city: String(c.city || '').trim(),
          state: String(c.state || 'FL').trim(),
          zip: String(c.zip || '').trim(),
          askingPrice: String(c.askingPrice || '').trim(),
          askingRent: String(c.askingRent || '').trim(),
          bedrooms: String(c.bedrooms || '').trim(),
          bathrooms: String(c.bathrooms || '').trim(),
          sqFt: String(c.sqFt || '').trim(),
          buildingSizeSqFt: String(c.buildingSizeSqFt || '').trim(),
          lotSize: String(c.lotSize || '').trim(),
          yearBuilt: String(c.yearBuilt || '').trim(),
          propertyType: String(c.propertyType || '').trim(),
          transactionType: String(c.transactionType || 'For Sale').trim(),
          status: String(c.status || 'Active').trim(),
          propertyDescription: String(c.propertyDescription || '').trim(),
          sourcePlatform: String(c.sourcePlatform || 'MLS Syndication').trim(),
          sourceUrl: String(c.sourceUrl || '').trim(),
          photos: Array.isArray(c.photos)
            ? c.photos.filter((p: any) => typeof p === 'string' && p.startsWith('http')).slice(0, 10)
            : [],
          alreadyInPortal: Boolean(match),
          existingListingId: match?.id,
        };
      });

    return NextResponse.json(
      {
        ok: true,
        candidates,
        sources: res.sources || [],
        model: res.model,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('POST /api/listings/scan-mls error:', err);
    return NextResponse.json({ error: 'Failed to scan MLS syndication' }, { status: 500 });
  }
}

