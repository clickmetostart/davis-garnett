import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  MAINTENANCE_MODE_ENABLED,
  PREVIEW_COOKIE_NAME,
  verifyPreviewBypassToken,
} from '@/lib/previewGate';

function hasValidPortalSession(request: NextRequest): boolean {
  const sessionCookie = request.cookies.get('mock_session_v4');
  if (!sessionCookie?.value) return false;

  try {
    const sessionData = JSON.parse(
      Buffer.from(sessionCookie.value, 'base64').toString('utf-8')
    );
    return Boolean(sessionData && (sessionData.email || sessionData.role));
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Allow static assets, media, API routes, Next.js assets, and SEO files
  if (
    pathname.match(/\.(png|jpg|jpeg|webp|gif|svg|ico|mp4|webm|pdf|otf|ttf|woff|woff2|xml|txt)$/i) ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/hero-videos-homepage/') ||
    pathname.startsWith('/new-images/') ||
    pathname.startsWith('/city-photos/') ||
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt'
  ) {
    return NextResponse.next();
  }

  const isPortalAuthenticated = hasValidPortalSession(request);

  // Protect administrative and internal back-office routes under /clickme
  if (pathname.startsWith('/clickme')) {
    if (!isPortalAuthenticated) {
      const url = request.nextUrl.clone();
      const target = `${pathname}${search}`;
      url.pathname = '/login';
      url.search = `?redirect=${encodeURIComponent(target)}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // Always allow login, maintenance/updating view, and private client token links
  if (
    pathname === '/login' ||
    pathname === '/updating' ||
    pathname.startsWith('/portal/') ||
    pathname.startsWith('/chat/')
  ) {
    return NextResponse.next();
  }

  // Temporary internal review gate for public website routes (HTTP 503 for Google/Bing safety)
  if (MAINTENANCE_MODE_ENABLED) {
    const previewToken = request.cookies.get(PREVIEW_COOKIE_NAME)?.value;
    const isUnlocked = isPortalAuthenticated || verifyPreviewBypassToken(previewToken);

    if (!isUnlocked) {
      const url = request.nextUrl.clone();
      url.pathname = '/updating';
      url.search = '';

      // Social share fetchers ignore OpenGraph tags on 5xx responses; serve the same updating screen with 200 to preview bots only.
      const ua = request.headers.get('user-agent') || '';
      const isSocialPreviewBot =
        /facebookexternalhit|Facebot|Twitterbot|LinkedInBot|WhatsApp|Slackbot|Discordbot|TelegramBot|Pinterest/i.test(
          ua
        );

      const response = isSocialPreviewBot
        ? NextResponse.rewrite(url)
        : NextResponse.rewrite(url, {
            status: 503,
            statusText: 'Service Unavailable',
          });

      if (!isSocialPreviewBot) {
        response.headers.set('Retry-After', '86400');
      }
      response.headers.set('Cache-Control', 'no-store, must-revalidate');
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
