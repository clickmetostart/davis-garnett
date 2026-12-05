import type { ListingImage } from '@/types/listings';

export function slugifyListing(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

/**
 * Normalizes any listing `images` shape (`{ main, gallery, 0 }`, `ListingImage[]`,
 * or `string[]`) into an ordered, deduplicated `ListingImage[]` where index 0
 * is always the Hero Cover photo.
 */
export function normalizeListingImages(images: any): ListingImage[] {
  if (!images) return [];

  const collected: Array<{ url: string; id?: string; caption?: string; sortOrder?: number }> = [];

  if (Array.isArray(images)) {
    const sorted = [...images].sort(
      (a: any, b: any) => (a?.sortOrder ?? 9999) - (b?.sortOrder ?? 9999)
    );
    for (const item of sorted) {
      if (typeof item === 'string' && item.trim()) {
        collected.push({ url: item.trim() });
      } else if (item && typeof item.url === 'string' && item.url.trim()) {
        collected.push({
          url: item.url.trim(),
          id: item.id,
          caption: item.caption,
          sortOrder: item.sortOrder,
        });
      }
    }
  } else if (typeof images === 'object') {
    if (typeof images.main === 'string' && images.main.trim()) {
      collected.push({
        url: images.main.trim(),
        id: images[0]?.id,
        caption: images[0]?.caption,
      });
    }
    if (Array.isArray(images.gallery)) {
      for (const g of images.gallery) {
        if (typeof g === 'string' && g.trim()) {
          collected.push({ url: g.trim() });
        } else if (g && typeof g.url === 'string' && g.url.trim()) {
          collected.push({ url: g.url.trim(), id: g.id, caption: g.caption });
        }
      }
    }
    // Also inspect numeric keys (0, 1, 2...) if gallery was missing
    for (const key of Object.keys(images)) {
      if (/^\d+$/.test(key)) {
        const entry = images[key];
        if (entry && typeof entry.url === 'string' && entry.url.trim()) {
          collected.push({
            url: entry.url.trim(),
            id: entry.id,
            caption: entry.caption,
          });
        }
      }
    }
  }

  const seen = new Set<string>();
  const deduped: ListingImage[] = [];
  for (const item of collected) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    const idx = deduped.length;
    deduped.push({
      id: item.id || `img-${idx + 1}`,
      url: item.url,
      caption: item.caption,
      isHero: idx === 0,
      sortOrder: idx + 1,
    });
  }

  return deduped;
}

/**
 * Serializes `ListingImage[]` into the canonical hybrid object format
 * consumed across `/listings/[slug]`, `/properties`, `/clickme/listings`,
 * and `/clickme/marketing`.
 */
export function serializeListingImages(list: ListingImage[]) {
  const clean = normalizeListingImages(list);
  const hero = clean[0];
  return {
    main: hero?.url || '',
    gallery: clean.map((img) => img.url),
    ...(hero
      ? {
          0: {
            ...hero,
            isHero: true,
            sortOrder: 1,
          },
        }
      : {}),
  };
}

export function getPrimaryListingImage(images: any): string {
  return normalizeListingImages(images)[0]?.url || '';
}

export function getListingPhotoCount(images: any): number {
  return normalizeListingImages(images).length;
}

export function isUnoptimizedListingSrc(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('/api/media/') ||
    url.startsWith('http://') ||
    url.startsWith('https://')
  );
}

