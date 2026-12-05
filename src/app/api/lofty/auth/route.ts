import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_deleteLoftyToken, kv_getLoftyToken, kv_setLoftyToken } from '@/lib/kv';

async function verifyLoftyToken(token: string): Promise<{ ok: boolean; status?: number; message?: string }> {
  try {
    const res = await fetch('https://api.lofty.com/v2.0/listings/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        searchScope: 'office',
        soldFlag: false,
        pageSize: 1,
        pageNum: 1,
      }),
    });
    if (res.ok) return { ok: true, status: res.status };
    const text = await res.text().catch(() => '');
    return {
      ok: false,
      status: res.status,
      message: `Lofty returned ${res.status}${text ? `: ${text.slice(0, 120)}` : ''}`,
    };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Could not reach Lofty API' };
  }
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { action, code, accessToken, apiKey } = body;

    if (action === 'disconnect') {
      await kv_deleteLoftyToken();
      return NextResponse.json({ ok: true, disconnected: true }, { status: 200 });
    }

    if (action === 'test') {
      const existing = await kv_getLoftyToken();
      if (!existing?.access_token) {
        return NextResponse.json(
          { ok: false, error: 'No Lofty API key is saved yet.' },
          { status: 400 }
        );
      }
      const check = await verifyLoftyToken(existing.access_token);
      return NextResponse.json(
        {
          ok: check.ok,
          message: check.ok
            ? 'Lofty API key verified — live connection is working.'
            : check.message || 'Lofty API key could not be verified.',
        },
        { status: check.ok ? 200 : 400 }
      );
    }

    const directToken = String(accessToken || apiKey || '').trim();
    if (directToken) {
      const check = await verifyLoftyToken(directToken);
      if (!check.ok && check.status === 401) {
        return NextResponse.json(
          {
            error:
              'Lofty rejected that API key (401 Unauthorized). Please double-check your Lofty key and try again.',
          },
          { status: 400 }
        );
      }

      await kv_setLoftyToken({
        access_token: directToken,
        timestamp: Date.now(),
      });
      return NextResponse.json(
        {
          message: 'Success',
          verified: check.ok,
          warning: check.ok ? undefined : check.message,
          source: 'direct_token',
        },
        { status: 200 }
      );
    }

    if (!code) {
      return NextResponse.json(
        { error: 'Please paste your Lofty API Key or Token.' },
        { status: 400 }
      );
    }

    const clientId = process.env.LOFTY_CLIENT_ID;
    const clientSecret = process.env.LOFTY_CLIENT_SECRET;
    const redirectUri = process.env.LOFTY_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      return NextResponse.json(
        { error: 'Lofty OAuth environment variables are not configured.' },
        { status: 500 }
      );
    }

    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    });

    const response = await fetch('https://crm.lofty.com/api/user-web/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: 'Failed to exchange token with Lofty.', details: data },
        { status: response.status }
      );
    }

    await kv_setLoftyToken({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
      timestamp: Date.now(),
    });

    return NextResponse.json({ message: 'Success', verified: true }, { status: 200 });
  } catch (error) {
    console.error('Error in Lofty auth route:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
