import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getLoftyToken } from '@/lib/kv';

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const scopeParam = searchParams.get('scope') === 'office' ? 'office' : 'all';

    const tokenData = await kv_getLoftyToken();
    if (!tokenData?.access_token) {
      return NextResponse.json(
        { error: 'Lofty is not connected yet. Paste your Lofty API key first.' },
        { status: 401 }
      );
    }

    const response = await fetch('https://api.lofty.com/v2.0/listings/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        searchScope: scopeParam,
        soldFlag: false,
        pageSize: 20,
        pageNum: 1,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch listings from Lofty', details: data },
        { status: response.status }
      );
    }

    const loftyListings = data.data?.list || data.list || data.results || [];
    const mappedListings = loftyListings.map((l: any) => ({
      id: l.listingId || l.id || Math.random().toString(),
      title: l.propertyAddress || l.address || 'MLS Listing',
      city: l.city || '',
      state: l.state || '',
      zip: l.zipCode || l.zip || '',
      askingPrice: l.price ? `$${Number(l.price).toLocaleString()}` : 'Unpriced',
      bedrooms: l.beds || '',
      bathrooms: l.baths || '',
      sqFt: l.sqft || l.squareFeet || '',
      propertyType: l.propertyType || 'Residential',
      images: l.photoUrls
        ? l.photoUrls.map((url: string, idx: number) => ({ id: `${idx}`, url }))
        : [{ id: '1', url: l.coverPhoto || l.image || '' }],
      status: l.status || 'Active',
      featured: false,
      sourcePlatform: 'Lofty',
      listingOrigin: scopeParam === 'office' ? 'align-right-office' : 'lofty-mls',
      listingOfficeName:
        l.officeName || l.listingOfficeName || 'Align Right Realty Carrollwood',
    }));

    return NextResponse.json(mappedListings, { status: 200 });
  } catch (error) {
    console.error('Error fetching Lofty listings:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
