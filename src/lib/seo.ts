import type { Metadata } from "next";

export const SITE_URL = "https://www.davisgarnettsells.com";
export const SITE_NAME = "Davis & Garnett Real Estate Advisors";
export const DEFAULT_OG_IMAGE = "/davis-garnett-real-estate-advisors-cover-image-2.jpg";
export const OFFICE_GBP_URL = "https://share.google/XMpv7TSdYT1Z2ZzyY";
export const TEAM_SAME_AS: string[] = [
  OFFICE_GBP_URL,
  `${SITE_URL}/about/align-right-realty-carrollwood`,
  `${SITE_URL}/mark-davis-links`,
  `${SITE_URL}/rachael-garnett-links`,
];

/** Builds a Schema.org BreadcrumbList node for `@graph` structured data blocks. */
export function buildBreadcrumbSchema(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
    })),
  };
}

export interface BuildMetadataInput {
  title: string;
  description: string;
  path?: string;
  image?: string;
  type?: "website" | "article" | "profile";
  noIndex?: boolean;
}

/**
 * Cleanly fits a page `<title>` within Bing/Google SERP limits (default 65 chars)
 * without chopping mid-word or leaving trailing punctuation.
 */
export function fitSeoTitle(rawTitle: string, maxLen = 65): string {
  const clean = rawTitle.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;

  const trimWords = (text: string, limit: number): string => {
    const t = text.trim();
    if (t.length <= limit) return t;
    const sliced = t.slice(0, limit + 1);
    const lastSpace = sliced.lastIndexOf(" ");
    const cut = lastSpace > Math.floor(limit * 0.5) ? sliced.slice(0, lastSpace) : t.slice(0, limit);
    return cut.replace(/[\s,;:|\-—–(&/+]+$/g, "").trim();
  };

  const pipeIdx = clean.lastIndexOf(" | ");
  if (pipeIdx > 0) {
    let head = clean.slice(0, pipeIdx).trim();
    const rawBrand = clean.slice(pipeIdx + 3).trim();

    // Try progressively shorter brand tags before trimming the headline
    const brandCandidates: string[] = [rawBrand];
    if (/Davis & Garnett/i.test(rawBrand) && rawBrand !== "Davis & Garnett") {
      brandCandidates.push("Davis & Garnett");
    }
    if (/FL Real Estate Glossary/i.test(rawBrand)) {
      brandCandidates.push("FL Glossary");
    }
    if (/Davis & Garnett|FL Real Estate Glossary/i.test(rawBrand)) {
      brandCandidates.push("D&G");
    }

    for (const brand of brandCandidates) {
      const candidate = `${head} | ${brand}`;
      if (candidate.length <= maxLen) return candidate;
    }

    // If headline contains a colon or em-dash subtitle, see if main subject + brand fits cleanly
    for (const sep of [" — ", ": "]) {
      const sepIdx = head.indexOf(sep);
      if (sepIdx >= 22) {
        const shortHead = head.slice(0, sepIdx).trim();
        for (const brand of brandCandidates) {
          const candidate = `${shortHead} | ${brand}`;
          if (candidate.length <= maxLen) return candidate;
        }
      }
    }

    // Remove trailing parenthetical clarification if that lets full headline + brand fit
    const noParens = head.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
    if (noParens !== head && noParens.length >= 20) {
      for (const brand of brandCandidates) {
        const candidate = `${noParens} | ${brand}`;
        if (candidate.length <= maxLen) return candidate;
      }
      head = noParens;
    }

    // Final clean word-boundary trim with compact brand tag
    const compactBrand = /Glossary/i.test(rawBrand) ? "FL Glossary" : "D&G";
    const budget = maxLen - compactBrand.length - 3;
    return `${trimWords(head, budget)} | ${compactBrand}`;
  }

  return trimWords(clean, maxLen);
}

/**
 * Cleanly fits a `<meta name="description">` within Bing/Google's 160-char ceiling
 * (default 158 chars), preferring a complete sentence boundary over ellipses.
 */
export function fitSeoDescription(rawDesc: string, maxLen = 158): string {
  const clean = rawDesc.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;

  // Prefer accumulating complete sentences when they give a substantial description (>= 80 chars)
  const sentences = clean.split(/(?<=[.!?])\s+/);
  let acc = "";
  for (const s of sentences) {
    const next = acc ? `${acc} ${s}` : s;
    if (next.length <= maxLen) {
      acc = next;
    } else {
      break;
    }
  }
  if (acc.length >= 80) return acc;

  // Otherwise trim cleanly on a word boundary and finish with an ellipsis
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = (lastSpace > 80 ? sliced.slice(0, lastSpace) : clean.slice(0, maxLen - 1))
    .replace(/[\s,;:|\-—–(&/+]+$/g, "")
    .trim();
  return /[.!?]$/.test(cut) ? cut : `${cut}…`;
}

/**
 * Generates consistent OpenGraph, Twitter summary_large_image, and canonical metadata
 * across public Davis & Garnett routes, enforcing Bing/Google title & description limits.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  image,
  type = "website",
  noIndex = false,
}: BuildMetadataInput): Metadata {
  const coverImage = image || DEFAULT_OG_IMAGE;
  const canonicalUrl = path ? `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}` : undefined;
  const seoTitle = fitSeoTitle(title, 65);
  const seoDescription = fitSeoDescription(description, 158);

  return {
    title: seoTitle,
    description: seoDescription,
    ...(canonicalUrl && !noIndex ? { alternates: { canonical: canonicalUrl } } : {}),
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      siteName: SITE_NAME,
      locale: "en_US",
      type,
      images: [
        {
          url: coverImage,
          width: 1200,
          height: 630,
          alt: seoTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDescription,
      images: [coverImage],
    },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}

