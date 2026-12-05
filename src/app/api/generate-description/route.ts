import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { buildBrandSystemInstruction } from '@/lib/brandVoice';
import { generateGeminiJson, getGeminiStatus } from '@/lib/gemini';
import { PORTAL_CONFIG } from '@/lib/portalConfig';

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const data = await req.json();
    const cleanHighlights = Array.isArray(data.highlights)
      ? data.highlights.map((h: any) => String(h || '').trim()).filter(Boolean)
      : [];
    const factNotes = String(data.factNotes || '').trim();
    const existingPropDesc = String(data.propertyDescription || '').trim();

    const hasFacts = Boolean(
      String(data.title || '').trim() ||
        String(data.streetAddress || '').trim() ||
        String(data.city || '').trim() ||
        String(data.propertyType || '').trim() ||
        String(data.askingPrice || data.askingRent || '').trim() ||
        String(data.bedrooms || '').trim() ||
        String(data.bathrooms || '').trim() ||
        String(data.sqFt || '').trim() ||
        String(data.buildingSizeSqFt || '').trim() ||
        String(data.availableSpaceSqFt || '').trim() ||
        String(data.lotSize || '').trim() ||
        String(data.yearBuilt || '').trim() ||
        String(data.zoning || '').trim() ||
        String(data.capRate || '').trim() ||
        String(data.noi || '').trim() ||
        factNotes ||
        existingPropDesc ||
        cleanHighlights.length > 0
    );

    if (!hasFacts) {
      return NextResponse.json(
        {
          error:
            'Enter a few real property facts, highlights, or notes first so AI only polishes verified details.',
        },
        { status: 400 }
      );
    }

    const { configured } = getGeminiStatus();

    const factLines = [
      data.category ? `Category: ${data.category}` : '',
      data.propertyType ? `Property Type: ${data.propertyType}` : '',
      data.transactionType ? `Transaction: ${data.transactionType}` : '',
      data.mlsId ? `MLS #: ${data.mlsId}` : '',
      data.streetAddress || data.city
        ? `Address/Area: ${[data.streetAddress, data.city, data.state || 'FL', data.zip].filter(Boolean).join(', ')}`
        : '',
      data.neighborhood ? `Neighborhood/Subdivision: ${data.neighborhood}` : '',
      data.askingPrice || data.askingRent
        ? `Offering Price/Rent: ${data.askingPrice || data.askingRent}`
        : '',
      data.bedrooms ? `Bedrooms: ${data.bedrooms}` : '',
      data.bathrooms ? `Bathrooms: ${data.bathrooms}` : '',
      data.sqFt ? `Square Footage: ${data.sqFt}` : '',
      data.buildingSizeSqFt ? `Building Size (Sq Ft): ${data.buildingSizeSqFt}` : '',
      data.availableSpaceSqFt ? `Available Space (Sq Ft): ${data.availableSpaceSqFt}` : '',
      data.lotSize ? `Lot Size: ${data.lotSize}` : '',
      data.yearBuilt ? `Year Built: ${data.yearBuilt}` : '',
      data.hoaFee ? `HOA Fee: ${data.hoaFee}` : '',
      data.zoning ? `Zoning: ${data.zoning}` : '',
      data.capRate ? `Cap Rate: ${data.capRate}` : '',
      data.noi ? `NOI: ${data.noi}` : '',
      data.leaseType ? `Lease Type: ${data.leaseType}` : '',
      cleanHighlights.length > 0 ? `Verified Highlights: ${cleanHighlights.join(' | ')}` : '',
      factNotes ? `Agent Factual Notes / MLS Remarks:\n${factNotes}` : '',
      existingPropDesc ? `Current Draft Notes:\n${existingPropDesc}` : '',
    ].filter(Boolean);

    if (configured) {
      const prompt = `Polish the following VERIFIED real estate listing facts for ${PORTAL_CONFIG.brandName} into clear, accurate, luxury-grade property remarks.

STRICT FLORIDA REALTOR & FAIR HOUSING COMPLIANCE RULES (CRITICAL):
1. Use ONLY the facts explicitly provided below.
2. NEVER invent, guess, or assume ANY unstated details (no fabricated finishes, roof age, renovations, appliances, views, square footage, HOA rules, flood zones, school ratings, traffic counts, demographics, zoning uses, cap rates, or commute times).
3. NEVER use Fair Housing protected-class phrasing (e.g., no "great for families", "ideal for retirees", "young professionals", etc.).
4. If no location or neighborhood details were provided beyond city/state, keep "locationDescription" strictly to that city/area without inventing nearby landmarks or minutes away (or return "" if no location was provided).
5. If no investment/financial metrics (cap rate, NOI, lease structure, investment notes) were provided, return "investmentSummary": "".

PROVIDED FACTS:
${factLines.join('\n')}

Return ONLY valid JSON with exact keys:
{
  "propertyDescription": "Clean, factual 2-4 sentence description built strictly from the provided facts.",
  "locationDescription": "Clean 1-2 sentence factual location summary using ONLY the stated address/city/neighborhood (or empty string).",
  "investmentSummary": "Clean 1-2 sentence factual financial/investment summary ONLY if financial/commercial facts were provided, otherwise empty string."
}`;

      const systemInstruction = buildBrandSystemInstruction(
        data.primaryContact || 'Mark Davis & Rachael Garnett',
        data.category === 'Commercial' ? 'commercial_investor' : 'listing_agent'
      );

      const res = await generateGeminiJson<{
        propertyDescription: string;
        locationDescription?: string;
        investmentSummary?: string;
      }>(prompt, systemInstruction);

      if (res.ok && res.data?.propertyDescription) {
        return NextResponse.json(
          {
            propertyDescription: res.data.propertyDescription,
            locationDescription: res.data.locationDescription || '',
            investmentSummary: res.data.investmentSummary || '',
            provider: 'gemini',
            model: res.model,
          },
          { status: 200 }
        );
      }
    }

    // Strict factual fallback when Gemini is not configured — never fabricates details
    const specBits: string[] = [];
    if (data.bedrooms) specBits.push(`${data.bedrooms} bedrooms`);
    if (data.bathrooms) specBits.push(`${data.bathrooms} bathrooms`);
    if (data.sqFt) specBits.push(`${data.sqFt} sq ft`);
    if (data.buildingSizeSqFt) specBits.push(`${data.buildingSizeSqFt} sq ft building`);
    if (data.availableSpaceSqFt) specBits.push(`${data.availableSpaceSqFt} sq ft available`);
    if (data.lotSize) specBits.push(`${data.lotSize} lot`);
    if (data.yearBuilt) specBits.push(`built in ${data.yearBuilt}`);
    if (data.zoning) specBits.push(`zoned ${data.zoning}`);

    const label = [data.propertyType, data.transactionType].filter(Boolean).join(' · ') || (data.category || 'Property');
    const addr = [data.streetAddress, data.city, data.state].filter(Boolean).join(', ');

    const propParts: string[] = [];
    if (addr) {
      propParts.push(`${label} located at ${addr}.`);
    } else if (data.title) {
      propParts.push(`${data.title} (${label}).`);
    }
    if (specBits.length > 0) {
      propParts.push(`Recorded property specifications include ${specBits.join(', ')}.`);
    }
    if (cleanHighlights.length > 0) {
      propParts.push(`Key features noted: ${cleanHighlights.join('; ')}.`);
    }
    if (factNotes) {
      propParts.push(factNotes);
    }

    const locationDescription = addr
      ? `Located in ${[data.neighborhood, data.city, data.state || 'FL'].filter(Boolean).join(', ')}.`
      : '';

    const finBits: string[] = [];
    if (data.askingPrice || data.askingRent) finBits.push(`Offered at ${data.askingPrice || data.askingRent}`);
    if (data.leaseType) finBits.push(`${data.leaseType} lease structure`);
    if (data.capRate) finBits.push(`${data.capRate} cap rate`);
    if (data.noi) finBits.push(`${data.noi} NOI`);
    const investmentSummary =
      data.category === 'Commercial' && finBits.length > 0 ? `${finBits.join(' · ')}.` : '';

    return NextResponse.json(
      {
        propertyDescription: propParts.join(' ').trim() || existingPropDesc,
        locationDescription,
        investmentSummary,
        provider: 'template',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/generate-description error:', error);
    return NextResponse.json({ error: 'Failed to polish listing copy' }, { status: 500 });
  }
}
