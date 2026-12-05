import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  getGmailClientForAdvisor,
  mapHexToGmailLabelColor,
  resolveGmailAdvisorKey,
} from '@/lib/googleWorkspace';
import { kv_getLabels, kv_getLeads, kv_setLabels, type GmailAdvisorKey } from '@/lib/kv';

const CRM_PARENT_LABEL = 'D&G CRM';

async function ensureParentAndSyncLabels(
  gmail: NonNullable<Awaited<ReturnType<typeof getGmailClientForAdvisor>>>['gmail'],
  crmLabels: Array<{ name: string; color: string }>
): Promise<{
  pushedCount: number;
  labelIdByCrmName: Map<string, string>;
  gmailUserLabels: any[];
}> {
  const listRes = await gmail.users.labels.list({ userId: 'me' });
  const allLabels = listRes.data.labels || [];
  const byName = new Map(allLabels.map((l) => [String(l.name || ''), l]));

  if (!byName.has(CRM_PARENT_LABEL)) {
    const createdParent = await gmail.users.labels.create({
      userId: 'me',
      requestBody: {
        name: CRM_PARENT_LABEL,
        labelListVisibility: 'labelShow',
        messageListVisibility: 'show',
        color: { backgroundColor: '#f2c960', textColor: '#000000' },
      },
    });
    if (createdParent.data.name) byName.set(createdParent.data.name, createdParent.data);
  }

  let pushedCount = 0;
  const labelIdByCrmName = new Map<string, string>();

  for (const crmLbl of crmLabels) {
    const fullName = `${CRM_PARENT_LABEL}/${crmLbl.name}`;
    const gmailColor = mapHexToGmailLabelColor(crmLbl.color);
    const existing = byName.get(fullName);

    if (!existing) {
      try {
        const created = await gmail.users.labels.create({
          userId: 'me',
          requestBody: {
            name: fullName,
            labelListVisibility: 'labelShow',
            messageListVisibility: 'show',
            color: gmailColor,
          },
        });
        if (created.data.id) {
          labelIdByCrmName.set(crmLbl.name, created.data.id);
          pushedCount++;
        }
      } catch (err) {
        console.warn(`Failed to create Gmail label ${fullName}:`, err);
      }
    } else {
      if (existing.id) labelIdByCrmName.set(crmLbl.name, existing.id);
      if (existing.id && existing.color?.backgroundColor !== gmailColor.backgroundColor) {
        try {
          await gmail.users.labels.patch({
            userId: 'me',
            id: existing.id,
            requestBody: { color: gmailColor },
          });
          pushedCount++;
        } catch {
          // ignore color patch failure
        }
      }
    }
  }

  const gmailUserLabels = allLabels.filter((l) => l.type === 'user');
  return { pushedCount, labelIdByCrmName, gmailUserLabels };
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const direction = String(body.direction || 'sync_all');
    const requested = body.account;

    const targetKeys: GmailAdvisorKey[] =
      requested === 'both'
        ? ['mark', 'rachael']
        : [resolveGmailAdvisorKey(session, requested)];

    const connectedClients: Array<{
      key: GmailAdvisorKey;
      gmail: NonNullable<Awaited<ReturnType<typeof getGmailClientForAdvisor>>>['gmail'];
    }> = [];

    for (const key of targetKeys) {
      const c = await getGmailClientForAdvisor(key);
      if (c) connectedClients.push({ key, gmail: c.gmail });
    }

    if (connectedClients.length === 0) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error: 'No connected Gmail mailbox found for this advisor. Connect Gmail first.',
        },
        { status: 401 }
      );
    }

    let crmLabels = await kv_getLabels();
    let pushedCount = 0;
    let pulledCount = 0;
    let labeledThreadsCount = 0;

    for (const { gmail } of connectedClients) {
      const syncRes = await ensureParentAndSyncLabels(gmail, crmLabels);
      if (direction !== 'pull_gmail') {
        pushedCount += syncRes.pushedCount;
      }

      if (direction === 'sync_all' || direction === 'pull_gmail') {
        const existingCrmNames = new Set(
          crmLabels.map((l: any) => String(l.name || '').toLowerCase())
        );
        let crmDirty = false;
        for (const gLbl of syncRes.gmailUserLabels) {
          const rawName = String(gLbl.name || '').trim();
          if (!rawName || rawName === CRM_PARENT_LABEL) continue;
          const cleanName = rawName.startsWith(`${CRM_PARENT_LABEL}/`)
            ? rawName.slice(CRM_PARENT_LABEL.length + 1)
            : rawName;
          if (!cleanName || existingCrmNames.has(cleanName.toLowerCase())) continue;

          crmLabels.push({
            name: cleanName,
            color: gLbl.color?.backgroundColor || '#319795',
            isSystem: false,
          });
          existingCrmNames.add(cleanName.toLowerCase());
          pulledCount++;
          crmDirty = true;
        }
        if (crmDirty) {
          await kv_setLabels(crmLabels);
        }
      }

      if (direction === 'auto_label_leads' || direction === 'sync_all') {
        const leads = await kv_getLeads();
        const leadByEmail = new Map<string, string[]>();
        for (const lead of leads) {
          const em = String(lead.email || '').trim().toLowerCase();
          if (em && Array.isArray(lead.labels) && lead.labels.length > 0) {
            leadByEmail.set(em, lead.labels);
          }
        }

        if (leadByEmail.size > 0) {
          const threadsRes = await gmail.users.threads.list({
            userId: 'me',
            maxResults: 40,
          });
          const threads = threadsRes.data.threads || [];

          for (const th of threads) {
            if (!th.id) continue;
            const detail = await gmail.users.threads.get({
              userId: 'me',
              id: th.id,
              format: 'metadata',
              metadataHeaders: ['From', 'To'],
            });
            const msgs = detail.data.messages || [];
            const matchedLabelIds = new Set<string>();

            for (const m of msgs) {
              const hdrs = m.payload?.headers || [];
              const combined = hdrs.map((h) => String(h.value || '')).join(' ').toLowerCase();
              for (const [leadEmail, labelNames] of leadByEmail.entries()) {
                if (combined.includes(leadEmail)) {
                  for (const ln of labelNames) {
                    const gId = syncRes.labelIdByCrmName.get(ln);
                    if (gId) matchedLabelIds.add(gId);
                  }
                }
              }
            }

            if (matchedLabelIds.size > 0) {
              await gmail.users.threads.modify({
                userId: 'me',
                id: th.id,
                requestBody: { addLabelIds: Array.from(matchedLabelIds) },
              });
              labeledThreadsCount++;
            }
          }
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        pushedCount,
        pulledCount,
        labeledThreadsCount,
        accountsSynced: connectedClients.map((c) => c.key),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/google/labels-sync error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to sync Gmail & CRM labels' },
      { status: 500 }
    );
  }
}

