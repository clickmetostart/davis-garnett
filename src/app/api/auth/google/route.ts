import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  GOOGLE_WORKSPACE_SCOPES,
  createGoogleOAuthClient,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
  resolveGmailAdvisorKey,
} from '@/lib/googleWorkspace';
import { PORTAL_CONFIG } from '@/lib/portalConfig';

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const requestedAccount = searchParams.get('account');
  const advisorKey = resolveGmailAdvisorKey(session, requestedAccount);
  const redirectUri = getGoogleRedirectUri(req);

  if (!isGoogleOAuthConfigured()) {
    const html = `<!DOCTYPE html>
<html>
  <head><title>Google Workspace OAuth Setup Required</title></head>
  <body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;color:#111827;padding:32px;max-width:560px;margin:0 auto;">
    <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:24px;">
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.15em;color:#9A7D3A;margin:0 0 8px;">Davis &amp; Garnett Portal</p>
      <h2 style="margin:0 0 12px;font-size:20px;">Google Workspace OAuth Not Connected Yet</h2>
      <p style="font-size:14px;color:#4b5563;line-height:1.6;">Add <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> in Vercel Environment Variables, with this Authorized Redirect URI:</p>
      <pre style="background:#f3f4f6;padding:12px;border-radius:8px;font-size:12px;overflow:auto;">${redirectUri}</pre>
    </div>
  </body>
</html>`;
    return new NextResponse(html, { status: 503, headers: { 'Content-Type': 'text/html' } });
  }

  const advisor = PORTAL_CONFIG.advisors.find((a) => a.key === advisorKey);
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const statePayload = JSON.stringify({ advisorKey, nonce });
  const encodedState = Buffer.from(statePayload).toString('base64url');

  const oauth2Client = createGoogleOAuthClient(redirectUri);
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: true,
    scope: GOOGLE_WORKSPACE_SCOPES,
    login_hint: advisor?.email,
    state: encodedState,
  });

  const res = NextResponse.redirect(authUrl);
  res.cookies.set('dg_google_oauth_state', encodedState, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 10,
  });
  return res;
}

