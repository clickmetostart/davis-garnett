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
    const { configured } = getGeminiStatus();

    if (configured) {
      const prompt = `Write compelling, plain-English luxury real estate listing copy for ${PORTAL_CONFIG.brandName} in Tampa Bay, FL.
Category: ${data.category || 'Residential'}
Property Type: ${data.propertyType || 'Property'}
Address: ${data.streetAddress || ''} ${data.city || ''}, ${data.state || 'FL'}
Price / Rent: ${data.askingPrice || data.askingRent || 'Market Rate'}
Beds / Baths / SqFt: ${data.bedrooms || 'N/A'} beds, ${data.bathrooms || 'N/A'} baths, ${data.buildingSizeSqFt || data.sqFt || 'N/A'} sq ft
Highlights: ${Array.isArray(data.highlights) ? data.highlights.filter(Boolean).join(', ') : ''}

Return ONLY valid JSON with exact keys:
{
  "propertyDescription": "2-3 warm, vivid sentences about the property",
  "locationDescription": "2 sentences about the neighborhood and local access",
  "investmentSummary": "1-2 sentences on value/investment appeal (can be empty string for residential)"
}`;

      const systemInstruction = buildBrandSystemInstruction(
        data.primaryContact || 'Mark Davis & Rachael Garnett',
        data.category === 'Commercial' ? 'commercial_investor' : 'listing_agent'
      );

      const res = await generateGeminiJson<{
        propertyDescription: string;
        locationDescription: string;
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

    let propertyDescription = '';
    let locationDescription = '';
    let investmentSummary = '';

    if (data.category === 'Commercial') {
      propertyDescription = `Introducing an exceptional ${data.propertyType || 'Commercial'} opportunity at ${data.streetAddress || 'a prime location'}. Spanning ${data.buildingSizeSqFt || 'ample'} square feet, this property features ${data.highlights?.[0] || 'excellent amenities'} and ${data.highlights?.[1] || 'great potential'}. The versatile layout is perfect for a variety of business concepts seeking strong visibility.`;
      locationDescription = `Strategically positioned in ${data.city || 'a thriving Tampa Bay market'}, this site benefits from strong traffic counts and excellent demographics with easy access to major thoroughfares.`;
      investmentSummary = `Offered at ${data.askingPrice || data.askingRent || 'market rates'}, this property represents a compelling opportunity with solid local fundamentals.`;
    } else {
      propertyDescription = `Welcome to this inviting ${data.bedrooms || 'beautiful'} bedroom, ${data.bathrooms || 'well-appointed'} bathroom home located at ${data.streetAddress || 'a desirable Tampa Bay address'}. Featuring ${data.highlights?.[0] || 'an open floor plan'} and ${data.highlights?.[1] || 'modern finishes'}, this residence blends everyday comfort with thoughtful design.`;
      locationDescription = `Situated in ${data.city || 'a sought-after Tampa Bay neighborhood'}, residents enjoy convenient access to parks, dining, shopping, and coastal amenities.`;
    }

    return NextResponse.json(
      {
        propertyDescription,
        locationDescription,
        investmentSummary,
        provider: 'template',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/generate-description error:', error);
    return NextResponse.json({ error: 'Failed to generate content' }, { status: 500 });
  }
}
