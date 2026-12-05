import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { google } from 'googleapis';
import { getAgentSession } from '@/lib/auth';
import {
  createGoogleOAuthClient,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
} from '@/lib/googleWorkspace';
import {
  kv_getGmailConnection,
  kv_setGmailConnection,
  type GmailAdvisorKey,
} from '@/lib/kv';

export async function GET(req: Request) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json({ error: 'Google OAuth is not configured' }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const oauthError = searchParams.get('error');

  if (oauthError) {
    return new NextResponse(
      `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:32px;"><h3>Google sign-in cancelled</h3><p>${oauthError}</p></body></html>`,
      { status: 400, headers: { 'Content-Type': 'text/html' } }
    );
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get('dg_google_oauth_state')?.value;

  if (!code || !state || !savedState || state !== savedState) {
    return new NextResponse(
      `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:32px;"><h3>Invalid or expired OAuth state</h3><p>Please close this window and click Connect Gmail again.</p></body></html>`,
      { status: 400, headers: { 'Content-Type': 'text/html' } }
    );
  }

  try {
    let advisorKeyFromState: GmailAdvisorKey = 'mark';
    try {
      const parsed = JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
      if (parsed?.advisorKey === 'rachael') advisorKeyFromState = 'rachael';
    } catch {
      // default to mark
    }

    const redirectUri = getGoogleRedirectUri(req);
    const oauth2Client = createGoogleOAuthClient(redirectUri);
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    let connectedEmail = '';
    try {
      const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
      const profile = await gmail.users.getProfile({ userId: 'me' });
      connectedEmail = String(profile.data.emailAddress || '').toLowerCase();
    } catch {
      const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
      const info = await oauth2.userinfo.get();
      connectedEmail = String(info.data.email || '').toLowerCase();
    }

    let resolvedKey: GmailAdvisorKey = advisorKeyFromState;
    if (connectedEmail.includes('rachael') || connectedEmail.includes('garnett')) {
      resolvedKey = 'rachael';
    } else if (connectedEmail.includes('mark')) {
      resolvedKey = 'mark';
    }

    const existing = await kv_getGmailConnection(resolvedKey);
    const refreshToken = tokens.refresh_token || existing?.refreshToken || '';
    if (!refreshToken) {
      return new NextResponse(
        `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:32px;"><h3>Missing Refresh Token</h3><p>Please revoke access in Google Account permissions and reconnect so offline access is granted.</p></body></html>`,
        { status: 400, headers: { 'Content-Type': 'text/html' } }
      );
    }

    const session = await getAgentSession();
    await kv_setGmailConnection({
      advisorKey: resolvedKey,
      email: connectedEmail || existing?.email || `${resolvedKey}@davisgarnettsells.com`,
      refreshToken,
      accessToken: tokens.access_token || undefined,
      expiryDate: tokens.expiry_date || undefined,
      scope: tokens.scope || undefined,
      connectedAt: new Date().toISOString(),
      connectedBy: session?.email || connectedEmail,
    });

    const html = `<!DOCTYPE html>
<html>
  <head><title>Gmail Connected</title></head>
  <body style="background:#111111;color:#D4AF37;font-family:Inter,Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;">
    <h2 style="margin:0 0 8px;">Connected ${connectedEmail || resolvedKey}</h2>
    <p style="color:#ffffffb3;font-size:14px;margin:0;">Syncing your ClickMe mailbox...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage('AUTH_SUCCESS', window.location.origin);
        setTimeout(() => window.close(), 700);
      } else {
        window.location.href = '/clickme/communications?gmailConnected=1';
      }
    </script>
  </body>
</html>`;

    const res = new NextResponse(html, { status: 200, headers: { 'Content-Type': 'text/html' } });
    res.cookies.delete('dg_google_oauth_state');
    return res;
  } catch (err: any) {
    console.error('Google OAuth callback error:', err);
    return new NextResponse(
      `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:32px;"><h3>Google Connection Failed</h3><p>${err?.message || 'Unable to exchange OAuth code'}</p></body></html>`,
      { status: 500, headers: { 'Content-Type': 'text/html' } }
    );
  }
}

