import { google } from 'googleapis';
import type { AgentSession } from '@/lib/auth';
import {
  kv_getGmailConnection,
  type GmailAdvisorKey,
  type GmailConnectionRecord,
} from '@/lib/kv';
import { PORTAL_CONFIG } from '@/lib/portalConfig';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function getGoogleRedirectUri(req: Request): string {
  if (process.env.GOOGLE_REDIRECT_URI?.trim()) {
    return process.env.GOOGLE_REDIRECT_URI.trim();
  }
  const forwardedProto = req.headers.get('x-forwarded-proto');
  const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (forwardedHost) {
    const proto = forwardedProto || (forwardedHost.includes('localhost') ? 'http' : 'https');
    return `${proto}://${forwardedHost}/api/auth/google/callback`;
  }
  const url = new URL(req.url);
  return `${url.origin}/api/auth/google/callback`;
}

export function createGoogleOAuthClient(redirectUri?: string) {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID?.trim(),
    process.env.GOOGLE_CLIENT_SECRET?.trim(),
    redirectUri
  );
}

export function resolveGmailAdvisorKey(
  session: AgentSession | null,
  requestedAccount?: string | null
): GmailAdvisorKey {
  const reqLower = String(requestedAccount || '').trim().toLowerCase();
  if (reqLower === 'rachael' || reqLower.includes('rachael')) return 'rachael';
  if (reqLower === 'mark' || reqLower.includes('mark')) return 'mark';
  if (session?.agentKey === 'rachael') return 'rachael';
  return 'mark';
}

export async function getGmailClientForAdvisor(advisorKey: GmailAdvisorKey): Promise<{
  gmail: ReturnType<typeof google.gmail>;
  connection: GmailConnectionRecord;
  oauth2Client: InstanceType<typeof google.auth.OAuth2>;
} | null> {
  if (!isGoogleOAuthConfigured()) return null;
  const connection = await kv_getGmailConnection(advisorKey);
  if (!connection?.refreshToken) return null;

  const oauth2Client = createGoogleOAuthClient();
  oauth2Client.setCredentials({
    refresh_token: connection.refreshToken,
    access_token: connection.accessToken,
    expiry_date: connection.expiryDate,
  });

  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  return { gmail, connection, oauth2Client };
}

export async function sendViaConnectedGmail(options: {
  advisorKey: GmailAdvisorKey;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  html: string;
  replyTo?: string;
  threadId?: string;
}): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const client = await getGmailClientForAdvisor(options.advisorKey);
  if (!client) {
    return { ok: false, error: 'Gmail is not connected for this advisor' };
  }

  const advisor = PORTAL_CONFIG.advisors.find((a) => a.key === options.advisorKey);
  const fromHeader = advisor
    ? `"${advisor.name} | Davis & Garnett" <${client.connection.email}>`
    : client.connection.email;

  const emailLines = [
    `From: ${fromHeader}`,
    `To: ${options.to}`,
    ...(options.cc ? [`Cc: ${options.cc}`] : []),
    ...(options.bcc ? [`Bcc: ${options.bcc}`] : []),
    ...(options.replyTo ? [`Reply-To: ${options.replyTo}`] : []),
    `Subject: ${options.subject}`,
    'Content-Type: text/html; charset="UTF-8"',
    'MIME-Version: 1.0',
    '',
    options.html,
  ];

  const encodedEmail = Buffer.from(emailLines.join('\r\n'))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await client.gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedEmail,
      threadId: options.threadId || undefined,
    },
  });

  return { ok: true, messageId: res.data.id || undefined };
}

