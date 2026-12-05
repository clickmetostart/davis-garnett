import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getLeads } from '@/lib/kv';
import { escapeHtml, sendEmail, wrapDavisGarnettEmail } from '@/lib/mail';
import { PORTAL_CONFIG } from '@/lib/portalConfig';
import { getGmailClientForAdvisor, sendViaConnectedGmail } from '@/lib/googleWorkspace';

function buildAgentSignatureHtml(senderAgent: 'mark' | 'rachael' | 'both'): string {
  const mark = PORTAL_CONFIG.advisors.find((a) => a.key === 'mark')!;
  const rachael = PORTAL_CONFIG.advisors.find((a) => a.key === 'rachael')!;

  if (senderAgent === 'mark') {
    return `
      <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#374151;line-height:1.6;">
        <strong style="color:#0A1628;font-size:14px;">${escapeHtml(mark.name)}</strong><br/>
        <span>${escapeHtml(mark.role)} · ${escapeHtml(PORTAL_CONFIG.brokerageName)}</span><br/>
        <span>${escapeHtml(mark.license)} · <a href="tel:${escapeHtml(mark.phone)}" style="color:#9A7D3A;text-decoration:none;font-weight:bold;">${escapeHtml(mark.phone)}</a> · <a href="mailto:${escapeHtml(mark.email)}" style="color:#9A7D3A;text-decoration:none;">${escapeHtml(mark.email)}</a></span>
      </div>`;
  }

  if (senderAgent === 'rachael') {
    return `
      <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#374151;line-height:1.6;">
        <strong style="color:#0A1628;font-size:14px;">${escapeHtml(rachael.name)}</strong><br/>
        <span>${escapeHtml(rachael.role)} · ${escapeHtml(PORTAL_CONFIG.brokerageName)}</span><br/>
        <span>${escapeHtml(rachael.license)} · <a href="tel:${escapeHtml(rachael.phone)}" style="color:#9A7D3A;text-decoration:none;font-weight:bold;">${escapeHtml(rachael.phone)}</a> · <a href="mailto:${escapeHtml(rachael.email)}" style="color:#9A7D3A;text-decoration:none;">${escapeHtml(rachael.email)}</a></span>
      </div>`;
  }

  return `
    <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#374151;line-height:1.6;">
      <strong style="color:#0A1628;font-size:14px;">Mark Davis &amp; Rachael Garnett</strong><br/>
      <span>${escapeHtml(PORTAL_CONFIG.brandName)} · ${escapeHtml(PORTAL_CONFIG.brokerageName)}</span><br/>
      <span>Mark: <a href="tel:${escapeHtml(mark.phone)}" style="color:#9A7D3A;text-decoration:none;font-weight:bold;">${escapeHtml(mark.phone)}</a> · Rachael: <a href="tel:${escapeHtml(rachael.phone)}" style="color:#9A7D3A;text-decoration:none;font-weight:bold;">${escapeHtml(rachael.phone)}</a></span>
    </div>`;
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const mode = String(body.mode || 'preview'); // preview | test | quick | segment
    const subject = String(body.subject || 'Update from Davis & Garnett').trim();
    const heading = String(body.heading || subject).trim();
    const subheading = body.subheading ? String(body.subheading).trim() : undefined;
    const bodyText = String(body.bodyText || '').trim();
    const ctaLabel = body.ctaLabel ? String(body.ctaLabel).trim() : undefined;
    const ctaUrl = body.ctaUrl ? String(body.ctaUrl).trim() : PORTAL_CONFIG.siteUrl;
    const senderAgent: 'mark' | 'rachael' | 'both' =
      body.senderAgent === 'mark' || body.senderAgent === 'rachael' ? body.senderAgent : 'both';

    const paragraphs = bodyText
      .split(/\n{2,}/)
      .map((p) => `<p style="margin:0 0 14px 0;color:#1f2937;font-size:15px;line-height:1.65;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
      .join('');

    const bodyHtml = `
      ${paragraphs || '<p style="margin:0 0 14px 0;color:#1f2937;font-size:15px;line-height:1.65;">Hello from Davis &amp; Garnett Advisors!</p>'}
      ${buildAgentSignatureHtml(senderAgent)}
    `;

    const html = wrapDavisGarnettEmail({
      heading: escapeHtml(heading),
      subheading: subheading ? escapeHtml(subheading) : undefined,
      bodyHtml,
      ctaLabel: ctaLabel ? escapeHtml(ctaLabel) : undefined,
      ctaUrl,
    });

    if (mode === 'preview') {
      return NextResponse.json({ html }, { status: 200 });
    }

    let targets: string[] = [];
    if (mode === 'test') {
      if (session.email) targets = [session.email];
    } else if (mode === 'quick') {
      const rawList = Array.isArray(body.recipients)
        ? body.recipients
        : String(body.recipients || '').split(/[\s,;]+/);
      targets = rawList
        .map((r: string) => r.trim())
        .filter((r: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r))
        .slice(0, 15);
    } else if (mode === 'segment') {
      const leads = await kv_getLeads();
      const seg = String(body.segmentLabel || 'All Leads');
      const matched = leads.filter((l: any) => {
        if (!l.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(l.email).trim())) return false;
        if (seg === 'All Leads') return true;
        return Array.isArray(l.labels) && l.labels.includes(seg);
      });
      targets = Array.from(
        new Set(matched.map((l: any) => String(l.email).trim().toLowerCase()))
      ).slice(0, 50);
    }

    if (targets.length === 0) {
      return NextResponse.json(
        { error: 'No valid recipient email addresses found for this send.' },
        { status: 400 }
      );
    }

    const markAdvisor = PORTAL_CONFIG.advisors.find((a) => a.key === 'mark')!;
    const rachaelAdvisor = PORTAL_CONFIG.advisors.find((a) => a.key === 'rachael')!;
    const replyTo =
      senderAgent === 'mark'
        ? markAdvisor.email
        : senderAgent === 'rachael'
        ? rachaelAdvisor.email
        : PORTAL_CONFIG.supportEmail;

    const gmailClient =
      senderAgent === 'mark' || senderAgent === 'rachael'
        ? await getGmailClientForAdvisor(senderAgent)
        : null;

    const results = await Promise.all(
      targets.map(async (email) => {
        if (gmailClient && (senderAgent === 'mark' || senderAgent === 'rachael')) {
          try {
            const gRes = await sendViaConnectedGmail({
              advisorKey: senderAgent,
              to: email,
              subject,
              html,
              replyTo,
            });
            if (gRes.ok) {
              return { ok: true, mocked: false };
            }
          } catch (err) {
            console.warn('Connected Gmail send fallback to SMTP/Resend:', err);
          }
        }
        return sendEmail({
          to: email,
          subject,
          html,
          replyTo,
          fromName:
            senderAgent === 'mark'
              ? 'Mark Davis | Davis & Garnett'
              : senderAgent === 'rachael'
              ? 'Rachael Garnett | Davis & Garnett'
              : 'Davis & Garnett Advisors',
        });
      })
    );

    const sentCount = results.filter((r) => r.ok).length;
    const mocked = results.some((r) => r.mocked);

    return NextResponse.json(
      { ok: sentCount > 0, sentCount, totalTargets: targets.length, mocked, html },
      { status: 200 }
    );
  } catch (err) {
    console.error('POST /api/marketing/email error:', err);
    return NextResponse.json({ error: 'Failed to process branded email' }, { status: 500 });
  }
}

