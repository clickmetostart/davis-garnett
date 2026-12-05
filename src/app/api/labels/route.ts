import { NextResponse } from 'next/server';
import { kv_getLabels, kv_setLabels } from '@/lib/kv';
import { getGmailClientForAdvisor, mapHexToGmailLabelColor } from '@/lib/googleWorkspace';

export async function GET() {
  try {
    const labels = await kv_getLabels();
    return NextResponse.json({ labels }, { status: 200 });
  } catch (error) {
    console.error('Error fetching labels:', error);
    return NextResponse.json({ labels: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const labels = await kv_getLabels();

    const newLabel = {
      name: body.name,
      color: body.color || '#319795',
      isSystem: false,
    };

    labels.push(newLabel);
    await kv_setLabels(labels);

    // Best-effort push new CRM label into any connected Gmail mailbox under D&G CRM/
    await Promise.all(
      (['mark', 'rachael'] as const).map(async (key) => {
        const client = await getGmailClientForAdvisor(key);
        if (!client) return;
        try {
          const list = await client.gmail.users.labels.list({ userId: 'me' });
          const names = new Set((list.data.labels || []).map((l) => l.name));
          if (!names.has('D&G CRM')) {
            await client.gmail.users.labels.create({
              userId: 'me',
              requestBody: {
                name: 'D&G CRM',
                labelListVisibility: 'labelShow',
                messageListVisibility: 'show',
                color: { backgroundColor: '#f2c960', textColor: '#000000' },
              },
            });
          }
          const fullName = `D&G CRM/${newLabel.name}`;
          if (!names.has(fullName)) {
            await client.gmail.users.labels.create({
              userId: 'me',
              requestBody: {
                name: fullName,
                labelListVisibility: 'labelShow',
                messageListVisibility: 'show',
                color: mapHexToGmailLabelColor(newLabel.color),
              },
            });
          }
        } catch {
          // non-blocking
        }
      })
    );

    return NextResponse.json({ message: 'Success', label: newLabel }, { status: 201 });
  } catch (error) {
    console.error('Error creating label:', error);
    return NextResponse.json({ message: 'Error' }, { status: 500 });
  }
}
