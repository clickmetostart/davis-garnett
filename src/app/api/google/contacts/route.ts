import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  getPeopleClientForAdvisor,
  resolveGmailAdvisorKey,
} from '@/lib/googleWorkspace';
import { kv_getLeads, kv_setLeads } from '@/lib/kv';
import { PORTAL_CONFIG } from '@/lib/portalConfig';

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action === 'pull_contacts' ? 'pull_contacts' : 'push_leads';
    const advisorKey = resolveGmailAdvisorKey(session, body.account);

    const client = await getPeopleClientForAdvisor(advisorKey);
    if (!client) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error: 'Google account is not connected yet. Connect in Communications first.',
        },
        { status: 401 }
      );
    }

    if (!client.capabilities.contacts) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error: 'Google Contacts permission is not enabled yet. Click Connect / Upgrade Google Workspace.',
        },
        { status: 403 }
      );
    }

    const { people } = client;

    const listRes = await people.people.connections.list({
      resourceName: 'people/me',
      pageSize: 200,
      personFields: 'names,emailAddresses,phoneNumbers,organizations',
    });
    const connections = listRes.data.connections || [];

    if (action === 'push_leads') {
      const leads = await kv_getLeads();
      const existingEmails = new Set<string>();
      for (const person of connections) {
        for (const em of person.emailAddresses || []) {
          if (em.value) existingEmails.add(em.value.trim().toLowerCase());
        }
      }

      // Ensure "Davis & Garnett CRM" contact group exists
      let groupResourceName: string | undefined;
      try {
        const groupsRes = await people.contactGroups.list({ pageSize: 50 });
        const foundGroup = (groupsRes.data.contactGroups || []).find(
          (g) => g.name === 'Davis & Garnett CRM'
        );
        if (foundGroup?.resourceName) {
          groupResourceName = foundGroup.resourceName;
        } else {
          const createdGroup = await people.contactGroups.create({
            requestBody: { contactGroup: { name: 'Davis & Garnett CRM' } },
          });
          groupResourceName = createdGroup.data.resourceName || undefined;
        }
      } catch {
        // optional group tagging
      }

      let createdCount = 0;
      let skippedCount = 0;
      const createdResourceNames: string[] = [];

      for (const lead of leads) {
        if (Array.isArray(lead.labels) && lead.labels.includes('Trash')) continue;
        const email = String(lead.email || '').trim().toLowerCase();
        const phone = String(lead.phone || '').trim();
        if (!email && !phone) {
          skippedCount++;
          continue;
        }
        if (email && existingEmails.has(email)) {
          skippedCount++;
          continue;
        }

        const created = await people.people.createContact({
          requestBody: {
            names: [
              {
                givenName: lead.firstName || lead.name || 'Client',
                familyName: lead.lastName || '',
              },
            ],
            ...(email ? { emailAddresses: [{ value: email, type: 'work' }] } : {}),
            ...(phone ? { phoneNumbers: [{ value: phone, type: 'mobile' }] } : {}),
            biographies: lead.notes ? [{ value: String(lead.notes).slice(0, 500) }] : undefined,
          },
        });

        if (email) existingEmails.add(email);
        if (created.data.resourceName) {
          createdResourceNames.push(created.data.resourceName);
        }
        createdCount++;
      }

      if (groupResourceName && createdResourceNames.length > 0) {
        await people.contactGroups.members
          .modify({
            resourceName: groupResourceName,
            requestBody: { resourceNamesToAdd: createdResourceNames },
          })
          .catch(() => {});
      }

      return NextResponse.json(
        { ok: true, createdCount, skippedCount, advisorKey },
        { status: 200 }
      );
    }

    // pull_contacts -> import into ClickMe CRM without duplicates
    const leads = await kv_getLeads();
    const existingLeadEmails = new Set(
      leads.map((l: any) => String(l.email || '').trim().toLowerCase()).filter(Boolean)
    );
    const advisor = PORTAL_CONFIG.advisors.find((a) => a.key === advisorKey);
    const maxId = leads.reduce((m: number, l: any) => Math.max(m, Number(l.id) || 0), 0);
    let nextId = maxId + 1;
    let importedCount = 0;
    let skippedCount = 0;

    for (const person of connections) {
      const email = String(person.emailAddresses?.[0]?.value || '').trim().toLowerCase();
      const phone = String(person.phoneNumbers?.[0]?.value || '').trim();
      const firstName = String(person.names?.[0]?.givenName || '').trim();
      const lastName = String(person.names?.[0]?.familyName || '').trim();

      if (!email && !phone) {
        skippedCount++;
        continue;
      }
      if (email && existingLeadEmails.has(email)) {
        skippedCount++;
        continue;
      }

      leads.unshift({
        id: nextId++,
        firstName: firstName || email.split('@')[0] || 'Contact',
        lastName,
        email,
        phone,
        status: 'New',
        labels: ['Google Contacts'],
        assignedTo: advisor?.name || 'Mark Davis',
        source: `Google Contacts (${advisorKey})`,
        createdAt: new Date().toISOString(),
      });
      if (email) existingLeadEmails.add(email);
      importedCount++;
    }

    if (importedCount > 0) {
      await kv_setLeads(leads);
    }

    return NextResponse.json(
      { ok: true, importedCount, skippedCount, advisorKey },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/google/contacts error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to sync Google Contacts' },
      { status: 500 }
    );
  }
}

