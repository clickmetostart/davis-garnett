import { NextResponse } from 'next/server';
import { kv_getLeads, kv_getListings, kv_setLeads } from '@/lib/kv';
import { escapeHtml, resolveTeamRecipients, sendEmail, wrapDavisGarnettEmail } from '@/lib/mail';
import { PORTAL_CONFIG } from '@/lib/portalConfig';
import { syncLeadToGoogleContacts } from '@/lib/googleWorkspace';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const listingSlug = String(body.listingSlug || '').trim();
    const propertyAddress = String(body.propertyAddress || body.listingTitle || 'Open House Property').trim();
    const workingWithAgent = String(body.workingWithAgent || 'No');
    const timeline = String(body.timeline || 'Exploring / 3–6 Months');
    const notes = String(body.notes || '').trim();

    if (!name || (!email && !phone)) {
      return NextResponse.json(
        { error: 'Please enter your name and either an email or phone number.' },
        { status: 400 }
      );
    }

    const parts = name.split(/\s+/);
    const firstName = parts[0] || name;
    const lastName = parts.slice(1).join(' ');
    const now = new Date().toISOString();

    const leads = await kv_getLeads();
    const newLead = {
      id: Date.now(),
      firstName,
      lastName,
      email,
      phone,
      status: 'New',
      source: 'Open House QR Sign-In',
      labels: ['Open House'],
      isShared: true,
      date: now,
      notes: [
        `Open House Sign-In: ${propertyAddress}`,
        `Working with agent: ${workingWithAgent}`,
        `Timeline: ${timeline}`,
        notes ? `Visitor Notes: ${notes}` : '',
      ]
        .filter(Boolean)
        .join(' | '),
    };
    leads.unshift(newLead);
    await kv_setLeads(leads);
    await syncLeadToGoogleContacts(newLead);

    // Send warm branded thank-you to visitor if email was given
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const mark = PORTAL_CONFIG.advisors.find((a) => a.key === 'mark')!;
      const rachael = PORTAL_CONFIG.advisors.find((a) => a.key === 'rachael')!;
      const allListings = await kv_getListings().catch(() => []);
      const matchedListing = listingSlug
        ? allListings.find((l: any) => l.slug === listingSlug || String(l.id) === listingSlug)
        : null;
      const listingUrl = matchedListing?.slug
        ? `${PORTAL_CONFIG.siteUrl}/listings/${matchedListing.slug}`
        : PORTAL_CONFIG.siteUrl;
      const listingPrice =
        matchedListing?.price || matchedListing?.askingPrice || matchedListing?.askingRent || '';

      const clientHtml = wrapDavisGarnettEmail({
        heading: `Thanks for Visiting ${escapeHtml(propertyAddress)}!`,
        subheading: 'Davis & Garnett Real Estate Advisors',
        bodyHtml: `
          <p style="margin:0 0 14px 0;">Hi ${escapeHtml(firstName)},</p>
          <p style="margin:0 0 14px 0;">Thank you for signing in at our open house for <strong>${escapeHtml(propertyAddress)}</strong>${listingPrice ? ` (${escapeHtml(String(listingPrice))})` : ''}! You can view the full property details, photos, and info sheet anytime using the button below.</p>
          <p style="margin:0;"><strong>Mark Davis:</strong> ${escapeHtml(mark.phone)}<br/><strong>Rachael Garnett:</strong> ${escapeHtml(rachael.phone)}</p>
        `,
        ctaLabel: matchedListing ? 'View Property Details & Pricing' : 'Browse Active Listings',
        ctaUrl: listingUrl,
      });
      await sendEmail({
        to: email,
        subject: `Thank you for visiting ${propertyAddress} — Davis & Garnett`,
        html: clientHtml,
        replyTo: PORTAL_CONFIG.supportEmail,
      }).catch(console.error);
    }

    // Notify Mark & Rachael
    const routing = resolveTeamRecipients('both');
    const adminHtml = wrapDavisGarnettEmail({
      heading: 'New Open House Sign-In',
      subheading: escapeHtml(propertyAddress),
      bodyHtml: `
        <p style="margin:0 0 8px 0;"><strong>Visitor:</strong> ${escapeHtml(name)}</p>
        <p style="margin:0 0 8px 0;"><strong>Phone:</strong> ${escapeHtml(phone || 'Not provided')}</p>
        <p style="margin:0 0 8px 0;"><strong>Email:</strong> ${escapeHtml(email || 'Not provided')}</p>
        <p style="margin:0 0 8px 0;"><strong>Working With Agent:</strong> ${escapeHtml(workingWithAgent)}</p>
        <p style="margin:0 0 8px 0;"><strong>Timeline:</strong> ${escapeHtml(timeline)}</p>
        ${notes ? `<p style="margin:12px 0 0 0;"><strong>Notes:</strong> ${escapeHtml(notes)}</p>` : ''}
      `,
      ctaLabel: 'View Lead in CRM →',
      ctaUrl: `${PORTAL_CONFIG.siteUrl}/clickme/crm/${newLead.id}`,
    });
    await sendEmail({
      to: routing.to,
      cc: routing.cc,
      bcc: routing.bcc,
      subject: `Open House Sign-In: ${name} at ${propertyAddress}`,
      html: adminHtml,
    }).catch(console.error);

    return NextResponse.json({ ok: true, leadId: newLead.id }, { status: 201 });
  } catch (err) {
    console.error('POST /api/open-house/signin error:', err);
    return NextResponse.json({ error: 'Failed to save sign-in' }, { status: 500 });
  }
}

