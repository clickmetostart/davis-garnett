import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getSettings, kv_setSettings } from '@/lib/kv';

export async function GET() {
  try {
    const data = await kv_getSettings();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: 'Failed to read data' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const data = await kv_getSettings();

    if (body.onboarding) {
      data.onboarding = {
        ...(data.onboarding || {}),
        ...body.onboarding,
      };
    }

    if (body.formRouting) {
      data.formRouting = body.formRouting;
    }

    if (body.loftyIdx !== undefined) {
      data.loftyIdx = {
        ...(data.loftyIdx || {}),
        mapUrl: String(body.loftyIdx?.mapUrl || '').trim(),
        notes: String(body.loftyIdx?.notes || '').trim(),
      };
    }

    await kv_setSettings(data);
    return NextResponse.json({ success: true, settings: data });
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}

export const POST = PUT;
