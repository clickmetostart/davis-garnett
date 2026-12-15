import { NextResponse } from 'next/server';
import { PREVIEW_COOKIE_NAME, createPreviewBypassToken } from '@/lib/previewGate';

const TEAM_PIN_MAP: Record<string, string> = {
  '4127': 'Mark Davis',
  '3344': 'Rachael Garnett',
  '2641': 'Nick',
};

function getAuthorizedPinLabel(pin: string): string | null {
  const normalized = pin.replace(/\D/g, '').slice(0, 4);
  if (normalized.length !== 4) return null;

  if (TEAM_PIN_MAP[normalized]) {
    return TEAM_PIN_MAP[normalized];
  }

  const extraPins = (process.env.PREVIEW_BYPASS_PINS || '')
    .split(',')
    .map((p) => p.trim())
    .filter((p) => /^\d{4}$/.test(p));

  if (extraPins.includes(normalized)) {
    return 'Team Reviewer';
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const pin = typeof body?.pin === 'string' ? body.pin : String(body?.pin ?? '');
    const reviewer = getAuthorizedPinLabel(pin);

    if (!reviewer) {
      return NextResponse.json(
        { error: 'Invalid 4-digit PIN.' },
        { status: 401 }
      );
    }

    const token = createPreviewBypassToken(reviewer);
    const response = NextResponse.json({ success: true, reviewer });

    response.cookies.set(PREVIEW_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error('Site preview unlock error:', error);
    return NextResponse.json({ error: 'Unable to verify PIN.' }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete(PREVIEW_COOKIE_NAME);
  return response;
}

