import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  kv_getClientChat,
  kv_getLeads,
  kv_resolveChatToken,
  kv_saveClientChat,
  kv_setLeads,
} from '@/lib/kv';
import { escapeHtml, resolveTeamRecipients, sendEmail, wrapDavisGarnettEmail } from '@/lib/mail';
import { getAdvisorByOwner } from '@/lib/portalConfig';

async function resolveValidThread(token: string) {
  const leadId = await kv_resolveChatToken(token);
  if (!leadId) return { error: 'Invalid chat link', leadId: null, thread: null, lead: null };

  const thread = await kv_getClientChat(leadId);
  if (!thread || !thread.enabled || thread.token !== token) {
    return {
      error: 'This private messaging channel is disabled or has expired.',
      leadId: null,
      thread: null,
      lead: null,
    };
  }

  const leads = await kv_getLeads();
  const lead = leads.find((l: any) => String(l.id) === String(leadId)) || null;
  if (!lead) {
    return { error: 'Client record unavailable', leadId: null, thread: null, lead: null };
  }

  return { error: null, leadId, thread, lead, leads };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const resolved = await resolveValidThread(token);

  if (resolved.error || !resolved.thread || !resolved.lead) {
    return NextResponse.json(
      { error: resolved.error || 'Access denied' },
      { status: 403 }
    );
  }

  const { thread, lead } = resolved;
  const rawOwner = String(lead.assignedAdvisor || 'both').toLowerCase();
  const ownerKey: 'mark' | 'rachael' | 'both' =
    rawOwner === 'mark' ? 'mark' : rawOwner === 'rachael' ? 'rachael' : 'both';
  const advisors = getAdvisorByOwner(ownerKey);
  const primary = advisors[0];
  const advisor =
    advisors.length > 1
      ? {
          name: 'Mark Davis & Rachael Garnett',
          title: 'Davis & Garnett Advisory Team',
          phone: primary?.phone || '727-808-3344',
          email: primary?.email || 'rachael@davisgarnettsells.com',
        }
      : {
          name: primary?.name || 'Davis & Garnett Advisory',
          title: primary?.role || 'REALTOR® · Commercial & Residential Advisor',
          phone: primary?.phone || '727-808-3344',
          email: primary?.email || 'rachael@davisgarnettsells.com',
        };
  const clientName =
    [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'Valued Client';

  return NextResponse.json({
    clientName,
    advisor,
    advisors,
    messages: thread.messages || [],
    updatedAt: thread.updatedAt,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const resolved = await resolveValidThread(token);

  if (resolved.error || !resolved.thread || !resolved.lead || !resolved.leads) {
    return NextResponse.json(
      { error: resolved.error || 'Access denied' },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const text = String(body?.text || '').trim();
  if (!text) {
    return NextResponse.json({ error: 'Message text is required' }, { status: 400 });
  }

  const { thread, lead, leads, leadId } = resolved;
  const now = new Date().toISOString();
  const clientName =
    [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'Client';

  thread.messages.push({
    id: crypto.randomUUID(),
    sender: 'client',
    senderName: clientName,
    text: text.slice(0, 2000),
    createdAt: now,
  });
  thread.unreadForTeam = (thread.unreadForTeam || 0) + 1;
  thread.updatedAt = now;

  await kv_saveClientChat(thread);

  const idx = leads.findIndex((l: any) => String(l.id) === String(leadId));
  if (idx !== -1) {
    leads[idx] = {
      ...leads[idx],
      unreadChatCount: thread.unreadForTeam,
      chatEnabled: true,
      chatToken: thread.token,
    };
    await kv_setLeads(leads);
  }

  // Notify Mark & Rachael via email (non-blocking)
  const routing = resolveTeamRecipients(lead.assignedAdvisor);
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://www.davisgarnettsells.com'
  ).replace(/\/+$/, '');
  const crmUrl = `${siteUrl}/clickme/crm/${leadId}?tab=messages`;
  const subject = `VIP Chat Message from ${clientName}`;
  const bodyHtml = `
    <p style="margin:0 0 12px;"><strong>${escapeHtml(clientName)}</strong> sent a new instant message in their private Davis &amp; Garnett VIP chat:</p>
    <blockquote style="margin:0 0 18px;padding:12px 16px;background:#f8fafc;border-left:4px solid #319795;border-radius:6px;color:#0f172a;">
      ${escapeHtml(text).replace(/\n/g, '<br/>')}
    </blockquote>
  `;
  sendEmail({
    to: routing.to,
    cc: routing.cc,
    bcc: routing.bcc,
    subject,
    html: wrapDavisGarnettEmail({
      heading: subject,
      subheading: 'Direct Client Instant Message',
      bodyHtml,
      ctaLabel: 'Reply in CRM Profile',
      ctaUrl: crmUrl,
    }),
  }).catch((err) => console.warn('Client chat notification email failed:', err));

  return NextResponse.json({
    ok: true,
    messages: thread.messages,
    updatedAt: thread.updatedAt,
  });
}
