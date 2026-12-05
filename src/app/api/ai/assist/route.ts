import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  buildBrandSystemInstruction,
  buildLiveSitemapContext,
  ROLE_HAT_CONFIG,
  type RoleHatKey,
} from '@/lib/brandVoice';
import { generateGeminiJson, generateGeminiText, getGeminiStatus } from '@/lib/gemini';
import { PORTAL_CONFIG } from '@/lib/portalConfig';

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json(getGeminiStatus(), { status: 200 });
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || '');
    const status = getGeminiStatus();

    const agentVoice = String(body.agentVoice || session.displayName || 'Mark Davis & Rachael Garnett');
    const roleHat: RoleHatKey =
      body.roleHat && body.roleHat in ROLE_HAT_CONFIG ? body.roleHat : 'community_voice';
    const systemInstruction = buildBrandSystemInstruction(agentVoice, roleHat);

    if (action === 'test_connection') {
      if (!status.configured) {
        return NextResponse.json(
          {
            ok: false,
            configured: false,
            model: status.model,
            message: 'GEMINI_API_KEY is not set yet.',
          },
          { status: 200 }
        );
      }

      const res = await generateGeminiText(
        'Reply with only: Gemini connected for Davis & Garnett.'
      );
      return NextResponse.json(
        {
          ok: res.ok,
          configured: true,
          model: res.model || status.model,
          reply: res.text || '',
          error: res.error,
        },
        { status: 200 }
      );
    }

    if (action === 'polish_text') {
      const text = String(body.text || '').trim();
      const instruction = String(body.instruction || 'Polish and elevate for readability').trim();
      const context = String(body.context || 'Marketing Studio post').trim();
      if (!text) {
        return NextResponse.json({ error: 'Text is required' }, { status: 400 });
      }

      const isMarketing = /marketing/i.test(context);
      const sitemapCtx = isMarketing ? await buildLiveSitemapContext(text.slice(0, 140)) : null;

      if (status.configured) {
        const res = await generateGeminiText(
          `Instruction: ${instruction}
Context: ${context}
${sitemapCtx ? `\nIf natural, preserve or add 1–2 relevant internal links from:\n${sitemapCtx.suggestedLinks.slice(0, 4).map((l) => `- ${l.title}: ${l.url}`).join('\n')}` : ''}

Rewrite this text in the exact Davis & Garnett advisor voice (keep ## section headings if present, zero stiff jargon):\n\n${text}`,
          systemInstruction
        );
        if (res.ok && res.text) {
          return NextResponse.json(
            { text: res.text, provider: 'gemini', model: res.model },
            { status: 200 }
          );
        }
      }

      let fallback = text;
      if (/short/i.test(instruction)) {
        fallback = text.split(/\n{2,}/).slice(0, 2).join('\n\n');
      } else if (/tampa/i.test(instruction)) {
        fallback = `${text}\n\n## Local Tampa Bay Note\nEvery neighborhood from South Tampa and Bayshore to Carrollwood, Lutz, and Wesley Chapel moves at its own pace — reach out anytime to ${agentVoice} for local numbers.`;
      } else if (/warm/i.test(instruction)) {
        fallback = `Hi neighbor — wanted to share a quick update from ${agentVoice} at ${PORTAL_CONFIG.brandName}:\n\n${text}\n\nAlways here if you have questions!`;
      }
      return NextResponse.json({ text: fallback, provider: 'template' }, { status: 200 });
    }

    if (action === 'client_update') {
      const notes = String(body.notes || '').trim();
      const clientName = String(body.clientName || 'Client').trim();
      const projectTitle = String(body.projectTitle || 'Your Real Estate Project').trim();
      const stage = String(body.stage || '').trim();
      if (!notes) {
        return NextResponse.json({ error: 'Notes are required' }, { status: 400 });
      }

      if (status.configured) {
        const res = await generateGeminiText(
          `Turn these rough agent notes into a warm, crystal-clear, easy-to-read client portal update for ${clientName} on "${projectTitle}" (Stage: ${stage || 'Active'}).\nKeep it under 140 words, friendly, reassuring, and action-oriented.\n\nRough notes:\n${notes}`,
          systemInstruction
        );
        if (res.ok && res.text) {
          return NextResponse.json(
            { text: res.text, provider: 'gemini', model: res.model },
            { status: 200 }
          );
        }
      }

      const firstName = clientName.split(' ')[0] || 'there';
      const fallback = `Hi ${firstName},\n\nQuick update on ${projectTitle}: ${notes}\n\nPlease let us know if you have any questions — we are right here every step of the way!\n\nBest,\nMark & Rachael`;
      return NextResponse.json({ text: fallback, provider: 'template' }, { status: 200 });
    }

    if (action === 'agent_bio') {
      const firstName = String(body.firstName || '').trim();
      const lastName = String(body.lastName || '').trim();
      const title = String(body.title || 'Certified Commercial & Residential Advisor').trim();
      const companyName = String(body.companyName || PORTAL_CONFIG.brandName).trim();

      if (!firstName || !lastName) {
        return NextResponse.json(
          { error: 'First and Last Name are required' },
          { status: 400 }
        );
      }

      if (status.configured) {
        const res = await generateGeminiJson<{ shortBio: string; longBio: string }>(
          `Write an authentic, warm, approachable real estate advisor bio for ${firstName} ${lastName}, ${title} at ${companyName} (${PORTAL_CONFIG.brokerageName}) in Tampa Bay, FL.
Return ONLY JSON with keys "shortBio" (1-2 sentences) and "longBio" (2 short paragraphs, calm and trustworthy).`,
          systemInstruction
        );
        if (res.ok && res.data?.shortBio && res.data?.longBio) {
          return NextResponse.json(
            {
              shortBio: res.data.shortBio,
              longBio: res.data.longBio,
              provider: 'gemini',
              model: res.model,
            },
            { status: 200 }
          );
        }
      }

      return NextResponse.json(
        {
          shortBio: `${firstName} ${lastName} is a ${title} at ${companyName}, helping Tampa Bay buyers, sellers, and business owners move with clarity and confidence.`,
          longBio: `${firstName} ${lastName} serves as ${title} at ${companyName} (${PORTAL_CONFIG.brokerageName}), bringing local Tampa Bay market knowledge, honest communication, and hands-on guidance to every residential and commercial move.\n\nFocused on making every step clear from first tour through closing day, ${firstName} delivers steady support built on trust.`,
          provider: 'template',
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/ai/assist error:', err);
    return NextResponse.json({ error: 'AI assist failed' }, { status: 500 });
  }
}
