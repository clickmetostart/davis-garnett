import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getAgentSession } from '@/lib/auth';
import {
  kv_deleteChatToken,
  kv_getClientChat,
  kv_getLeads,
  kv_saveClientChat,
  kv_setLeads,
  type ClientChatThread,
} from '@/lib/kv';
import { escapeHtml, sendEmail, wrapDavisGarnettEmail } from '@/lib/mail';
import { sendViaConnectedGmail } from '@/lib/googleWorkspace';

function getOrigin(req: NextRequest): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    'https://davisgarnettsells.com'
  ).replace(/\/+$/, '');
}

async function syncLeadChatFlags(
  leadId: string,
  patch: { chatEnabled?: boolean; chatToken?: string; unreadChatCount?: number }
) {
  const leads = await kv_getLeads();
  const idx = leads.findIndex((l: any) => String(l.id) === String(leadId));
  if (idx === -1) return null;
  leads[idx] = { ...leads[idx], ...patch };
  await kv_setLeads(leads);
  return leads[idx];
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { leadId } = await params;
  const thread = await kv_getClientChat(leadId);
  const markRead = req.nextUrl.searchParams.get('markRead') === '1';

  if (thread && markRead && thread.unreadForTeam > 0) {
    thread.unreadForTeam = 0;
    await kv_saveClientChat(thread);
    await syncLeadChatFlags(leadId, { unreadChatCount: 0 });
  }

  const origin = getOrigin(req);
  const chatUrl = thread?.token ? `${origin}/chat/${thread.token}` : null;

  return NextResponse.json({
    thread: thread || {
      leadId: String(leadId),
      token: '',
      enabled: false,
      messages: [],
      unreadForTeam: 0,
      updatedAt: '',
    },
    chatUrl,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { leadId } = await params;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '').trim();
  const now = new Date().toISOString();
  const origin = getOrigin(req);

  const leads = await kv_getLeads();
  const lead = leads.find((l: any) => String(l.id) === String(leadId));
  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  let thread: ClientChatThread | null = await kv_getClientChat(leadId);

  if (action === 'enable') {
    if (!thread) {
      thread = {
        leadId: String(leadId),
        token: crypto.randomBytes(18).toString('base64url'),
        enabled: true,
        messages: [],
        unreadForTeam: 0,
        updatedAt: now,
        enabledAt: now,
      };
    } else {
      if (!thread.token) {
        thread.token = crypto.randomBytes(18).toString('base64url');
      }
      thread.enabled = true;
      thread.enabledAt = thread.enabledAt || now;
      thread.updatedAt = now;
    }
    await kv_saveClientChat(thread);
    await syncLeadChatFlags(leadId, {
      chatEnabled: true,
      chatToken: thread.token,
    });
    return NextResponse.json({
      thread,
      chatUrl: `${origin}/chat/${thread.token}`,
    });
  }

  if (action === 'disable') {
    if (thread) {
      thread.enabled = false;
      thread.updatedAt = now;
      await kv_saveClientChat(thread);
    }
    await syncLeadChatFlags(leadId, { chatEnabled: false });
    return NextResponse.json({
      thread: thread || {
        leadId: String(leadId),
        token: '',
        enabled: false,
        messages: [],
        unreadForTeam: 0,
        updatedAt: now,
      },
      chatUrl: null,
    });
  }

  if (action === 'regenerate') {
    if (thread?.token) {
      await kv_deleteChatToken(thread.token);
    }
    const nextToken = crypto.randomBytes(18).toString('base64url');
    thread = {
      leadId: String(leadId),
      token: nextToken,
      enabled: true,
      messages: thread?.messages || [],
      unreadForTeam: thread?.unreadForTeam || 0,
      updatedAt: now,
      enabledAt: now,
    };
    await kv_saveClientChat(thread);
    await syncLeadChatFlags(leadId, {
      chatEnabled: true,
      chatToken: thread.token,
    });
    return NextResponse.json({
      thread,
      chatUrl: `${origin}/chat/${thread.token}`,
    });
  }

  if (action === 'send') {
    if (!thread || !thread.enabled) {
      return NextResponse.json(
        { error: 'VIP instant messaging is disabled for this client. Enable it first.' },
        { status: 400 }
      );
    }
    const text = String(body?.text || '').trim();
    if (!text) {
      return NextResponse.json({ error: 'Message text is required' }, { status: 400 });
    }
    thread.messages.push({
      id: crypto.randomUUID(),
      sender: 'advisor',
      senderName: session.displayName || 'Davis & Garnett Advisor',
      text: text.slice(0, 2000),
      createdAt: now,
    });
    thread.unreadForTeam = 0;
    thread.updatedAt = now;
    await kv_saveClientChat(thread);
    await syncLeadChatFlags(leadId, { unreadChatCount: 0 });
    return NextResponse.json({
      thread,
      chatUrl: `${origin}/chat/${thread.token}`,
    });
  }

  if (action === 'email_invite') {
    if (!thread || !thread.enabled || !thread.token) {
      return NextResponse.json(
        { error: 'Enable VIP instant messaging before sending an invite.' },
        { status: 400 }
      );
    }
    const clientEmail = String(lead.email || '').trim();
    if (!clientEmail) {
      return NextResponse.json(
        { error: 'Client does not have an email address on file.' },
        { status: 400 }
      );
    }
    const chatUrl = `${origin}/chat/${thread.token}`;
    const clientName = [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'there';
    const subject = 'Your Private Direct Line — Davis & Garnett Real Estate';
    const bodyHtml = `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(clientName)},</p>
      <p style="margin:0 0 14px;">We&rsquo;ve opened a private, direct instant messaging line for you with ${escapeHtml(session.displayName || 'your Davis & Garnett advisor')}.</p>
      <p style="margin:0 0 14px;">Bookmark the link below on your phone or computer to send us quick messages anytime — no login or app download required.</p>
      <p style="margin:0;font-size:12px;color:#64748b;">Direct URL: ${escapeHtml(chatUrl)}</p>
    `;
    const html = wrapDavisGarnettEmail({
      heading: subject,
      subheading: 'Private VIP Client Instant Messaging',
      bodyHtml,
      ctaLabel: 'Open Private Direct Chat',
      ctaUrl: chatUrl,
    });

    const advisorKey = session.agentKey === 'mark' ? 'mark' : session.agentKey === 'rachael' ? 'rachael' : null;
    let sentVia = 'smtp';
    if (advisorKey) {
      const gmailRes = await sendViaConnectedGmail({
        advisorKey,
        to: clientEmail,
        subject,
        html,
      }).catch(() => null);
      if (gmailRes?.ok) {
        sentVia = `gmail:${advisorKey}`;
      }
    }

    if (sentVia === 'smtp') {
      await sendEmail({
        to: clientEmail,
        subject,
        html,
      });
    }

    return NextResponse.json({
      ok: true,
      sentVia,
      chatUrl,
    });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
