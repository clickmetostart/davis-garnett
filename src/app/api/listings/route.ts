import { NextResponse } from 'next/server';
import { kv_getListings, kv_setListings } from '@/lib/kv';
import { slugifyListing } from '@/lib/listingImages';

export async function GET() {
  try {
    const listings = await kv_getListings();
    const sortedListings = [...listings].sort((a: any, b: any) => {
      const d1 = new Date(a.createdAt || 0).getTime();
      const d2 = new Date(b.createdAt || 0).getTime();
      return d2 - d1;
    });
    return NextResponse.json(sortedListings, { status: 200 });
  } catch (error) {
    console.error('Error fetching listings:', error);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const listings = await kv_getListings();

    const nextId =
      listings.length > 0 ? Math.max(...listings.map((l: any) => parseInt(l.id, 10) || 0)) + 1 : 1;

    const rawSlug =
      slugifyListing(body.slug || body.title || body.streetAddress || `listing-${nextId}`) ||
      `listing-${nextId}`;
    let uniqueSlug = rawSlug;
    let counter = 2;
    while (listings.some((l: any) => l.slug === uniqueSlug)) {
      uniqueSlug = `${rawSlug}-${counter++}`;
    }

    const newListing = {
      ...body,
      id: nextId.toString(),
      slug: uniqueSlug,
      price: body.price || body.askingPrice || body.askingRent || undefined,
      address: body.address || body.streetAddress || undefined,
      description: body.description || body.propertyDescription || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    listings.push(newListing);
    await kv_setListings(listings);

    return NextResponse.json({ message: 'Success', listing: newListing }, { status: 201 });
  } catch (error) {
    console.error('Error adding listing:', error);
    return NextResponse.json({ message: 'Error' }, { status: 500 });
  }
}
