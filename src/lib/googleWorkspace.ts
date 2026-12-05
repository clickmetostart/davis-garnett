import { google } from 'googleapis';
import type { AgentSession } from '@/lib/auth';
import {
  kv_getGmailConnection,
  type GmailAdvisorKey,
  type GmailConnectionRecord,
} from '@/lib/kv';
import { PORTAL_CONFIG } from '@/lib/portalConfig';
import type { CalendarEventCategory } from '@/types/cms';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/contacts',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

export interface WorkspaceCapabilities {
  gmail: boolean;
  calendar: boolean;
  drive: boolean;
  contacts: boolean;
}

export function getWorkspaceCapabilities(
  conn: GmailConnectionRecord | null
): WorkspaceCapabilities {
  if (!conn?.refreshToken) {
    return { gmail: false, calendar: false, drive: false, contacts: false };
  }
  const scopeStr = String(conn.scope || '');
  return {
    gmail: true,
    calendar: scopeStr.includes('calendar'),
    drive: scopeStr.includes('drive'),
    contacts: scopeStr.includes('contacts'),
  };
}

export function getPartnerAdvisor(advisorKey: GmailAdvisorKey): {
  key: GmailAdvisorKey;
  name: string;
  email: string;
} {
  const partnerKey: GmailAdvisorKey = advisorKey === 'mark' ? 'rachael' : 'mark';
  const advisor = PORTAL_CONFIG.advisors.find((a) => a.key === partnerKey);
  return {
    key: partnerKey,
    name: advisor?.name || (partnerKey === 'mark' ? 'Mark Davis' : 'Rachael Garnett'),
    email: advisor?.email || `${partnerKey}@davisgarnettsells.com`,
  };
}

export const CALENDAR_CATEGORY_META: Record<
  CalendarEventCategory,
  { colorId: string; hex: string; pillClass: string }
> = {
  Showing: {
    colorId: '10',
    hex: '#059669',
    pillClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
  },
  'Open House': {
    colorId: '5',
    hex: '#D4AF37',
    pillClass: 'bg-amber-100 text-amber-900 border border-amber-300',
  },
  Inspection: {
    colorId: '6',
    hex: '#ea580c',
    pillClass: 'bg-orange-100 text-orange-900 border border-orange-300',
  },
  Closing: {
    colorId: '9',
    hex: '#2563eb',
    pillClass: 'bg-blue-100 text-blue-900 border border-blue-300',
  },
  Meeting: {
    colorId: '3',
    hex: '#7c3aed',
    pillClass: 'bg-violet-100 text-violet-900 border border-violet-300',
  },
  Marketing: {
    colorId: '7',
    hex: '#0d9488',
    pillClass: 'bg-teal-100 text-teal-900 border border-teal-300',
  },
  Reminder: {
    colorId: '1',
    hex: '#4f46e5',
    pillClass: 'bg-indigo-100 text-indigo-900 border border-indigo-300',
  },
};

// Official Gmail API label color palette (users.labels.create/patch only accepts these exact hex values)
const GMAIL_ALLOWED_COLORS: Array<{ bg: string; text: string }> = [
  { bg: '#16a766', text: '#ffffff' }, // emerald
  { bg: '#43d692', text: '#000000' }, // mint
  { bg: '#4986e7', text: '#ffffff' }, // royal blue
  { bg: '#285bac', text: '#ffffff' }, // deep navy
  { bg: '#a479e2', text: '#ffffff' }, // purple
  { bg: '#653e9b', text: '#ffffff' }, // deep violet
  { bg: '#f2c960', text: '#000000' }, // gold
  { bg: '#eaa041', text: '#000000' }, // amber
  { bg: '#f691b3', text: '#000000' }, // pink
  { bg: '#cc3a21', text: '#ffffff' }, // crimson
  { bg: '#fb4c2f', text: '#ffffff' }, // red-orange
  { bg: '#2da2bb', text: '#ffffff' }, // teal
  { bg: '#666666', text: '#ffffff' }, // slate gray
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [102, 102, 102];
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

export function mapHexToGmailLabelColor(hex?: string): {
  backgroundColor: string;
  textColor: string;
} {
  if (!hex) return { backgroundColor: '#666666', textColor: '#ffffff' };
  const [r1, g1, b1] = hexToRgb(hex);
  let best = GMAIL_ALLOWED_COLORS[0];
  let bestDist = Infinity;
  for (const cand of GMAIL_ALLOWED_COLORS) {
    const [r2, g2, b2] = hexToRgb(cand.bg);
    const dist = (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = cand;
    }
  }
  return { backgroundColor: best.bg, textColor: best.text };
}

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

async function getAuthenticatedOAuthForAdvisor(advisorKey: GmailAdvisorKey): Promise<{
  connection: GmailConnectionRecord;
  oauth2Client: InstanceType<typeof google.auth.OAuth2>;
  capabilities: WorkspaceCapabilities;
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

  return {
    connection,
    oauth2Client,
    capabilities: getWorkspaceCapabilities(connection),
  };
}

export async function getGmailClientForAdvisor(advisorKey: GmailAdvisorKey): Promise<{
  gmail: ReturnType<typeof google.gmail>;
  connection: GmailConnectionRecord;
  oauth2Client: InstanceType<typeof google.auth.OAuth2>;
} | null> {
  const auth = await getAuthenticatedOAuthForAdvisor(advisorKey);
  if (!auth) return null;
  return {
    gmail: google.gmail({ version: 'v1', auth: auth.oauth2Client }),
    connection: auth.connection,
    oauth2Client: auth.oauth2Client,
  };
}

export async function getCalendarClientForAdvisor(advisorKey: GmailAdvisorKey): Promise<{
  calendar: ReturnType<typeof google.calendar>;
  connection: GmailConnectionRecord;
  capabilities: WorkspaceCapabilities;
} | null> {
  const auth = await getAuthenticatedOAuthForAdvisor(advisorKey);
  if (!auth) return null;
  return {
    calendar: google.calendar({ version: 'v3', auth: auth.oauth2Client }),
    connection: auth.connection,
    capabilities: auth.capabilities,
  };
}

export async function getDriveClientForAdvisor(advisorKey: GmailAdvisorKey): Promise<{
  drive: ReturnType<typeof google.drive>;
  connection: GmailConnectionRecord;
  capabilities: WorkspaceCapabilities;
} | null> {
  const auth = await getAuthenticatedOAuthForAdvisor(advisorKey);
  if (!auth) return null;
  return {
    drive: google.drive({ version: 'v3', auth: auth.oauth2Client }),
    connection: auth.connection,
    capabilities: auth.capabilities,
  };
}

export async function getPeopleClientForAdvisor(advisorKey: GmailAdvisorKey): Promise<{
  people: ReturnType<typeof google.people>;
  connection: GmailConnectionRecord;
  capabilities: WorkspaceCapabilities;
} | null> {
  const auth = await getAuthenticatedOAuthForAdvisor(advisorKey);
  if (!auth) return null;
  return {
    people: google.people({ version: 'v1', auth: auth.oauth2Client }),
    connection: auth.connection,
    capabilities: auth.capabilities,
  };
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
