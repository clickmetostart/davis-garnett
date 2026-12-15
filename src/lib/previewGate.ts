import { createHmac, timingSafeEqual } from 'node:crypto';

export const PREVIEW_COOKIE_NAME = 'dg_site_preview_v1';

// Enabled by default for temporary internal review; set MAINTENANCE_MODE=false in env to reopen publicly.
export const MAINTENANCE_MODE_ENABLED = process.env.MAINTENANCE_MODE !== 'false';

const TOKEN_SECRET =
  process.env.PREVIEW_GATE_SECRET || 'dg-carrollwood-internal-review-2026-gate';

function signPayload(payloadB64: string): string {
  return createHmac('sha256', TOKEN_SECRET).update(payloadB64).digest('base64url');
}

export function createPreviewBypassToken(label: string): string {
  const payload = {
    v: 1,
    scope: 'internal_review',
    by: label,
    iat: Date.now(),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyPreviewBypassToken(token?: string | null): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return false;

  try {
    const expectedSig = signPayload(payloadB64);
    const a = Buffer.from(providedSig, 'utf-8');
    const b = Buffer.from(expectedSig, 'utf-8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return false;
    }
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    return decoded?.v === 1 && decoded?.scope === 'internal_review';
  } catch {
    return false;
  }
}

