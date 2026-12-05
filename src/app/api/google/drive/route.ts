import { NextResponse } from 'next/server';
import { Readable } from 'stream';
import { getAgentSession } from '@/lib/auth';
import {
  getDriveClientForAdvisor,
  getPartnerAdvisor,
  resolveGmailAdvisorKey,
} from '@/lib/googleWorkspace';

const PORTAL_ROOT_NAME = 'Davis & Garnett Portal Assets';
const DEFAULT_SUBFOLDERS = [
  'Brand Logos & Headshots',
  'Listing Photos',
  'Contracts & Blank Forms',
  'Marketing Flyers & PDFs',
  'Client Disclosures',
];

async function ensurePortalRootFolder(
  drive: NonNullable<Awaited<ReturnType<typeof getDriveClientForAdvisor>>>['drive'],
  advisorKey: 'mark' | 'rachael'
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const findRes = await drive.files.list({
    q: `name='${PORTAL_ROOT_NAME.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name, webViewLink)',
    pageSize: 1,
  });

  let root = findRes.data.files?.[0];
  let createdFresh = false;

  if (!root?.id) {
    const createRes = await drive.files.create({
      requestBody: {
        name: PORTAL_ROOT_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      },
      fields: 'id, name, webViewLink',
    });
    root = createRes.data;
    createdFresh = true;
  }

  if (createdFresh && root.id) {
    for (const subName of DEFAULT_SUBFOLDERS) {
      await drive.files
        .create({
          requestBody: {
            name: subName,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [root.id],
          },
          fields: 'id',
        })
        .catch(() => {});
    }

    const partner = getPartnerAdvisor(advisorKey);
    await drive.permissions
      .create({
        fileId: root.id,
        sendNotificationEmail: false,
        requestBody: {
          role: 'writer',
          type: 'user',
          emailAddress: partner.email,
        },
      })
      .catch(() => {});
  }

  return {
    id: root.id!,
    name: root.name || PORTAL_ROOT_NAME,
    webViewLink: root.webViewLink || undefined,
  };
}

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const advisorKey = resolveGmailAdvisorKey(session, searchParams.get('account'));
    const requestedFolderId = searchParams.get('folderId');

    const client = await getDriveClientForAdvisor(advisorKey);
    if (!client) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error: 'Google account is not connected yet.',
        },
        { status: 401 }
      );
    }
    if (!client.capabilities.drive) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error: 'Google Drive permission is not enabled yet. Click Connect Google Drive to authorize.',
        },
        { status: 403 }
      );
    }

    const rootFolder = await ensurePortalRootFolder(client.drive, advisorKey);
    const currentFolderId = requestedFolderId || rootFolder.id;

    const listRes = await client.drive.files.list({
      q: `'${currentFolderId.replace(/'/g, "\\'")}' in parents and trashed=false`,
      orderBy: 'folder,name',
      pageSize: 100,
      fields: 'files(id, name, mimeType, size, modifiedTime, webViewLink, webContentLink, thumbnailLink)',
    });

    const items = (listRes.data.files || []).map((f) => ({
      id: f.id!,
      name: f.name || 'Untitled',
      mimeType: f.mimeType || 'application/octet-stream',
      isDirectory: f.mimeType === 'application/vnd.google-apps.folder',
      size: Number(f.size || 0),
      modifiedTime: f.modifiedTime || '',
      webViewLink: f.webViewLink || '',
      webContentLink: f.webContentLink || '',
      thumbnailLink: f.thumbnailLink || '',
    }));

    return NextResponse.json(
      {
        ok: true,
        advisorKey,
        rootFolder,
        currentFolderId,
        items,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('GET /api/google/drive error:', err);
    return NextResponse.json(
      { error: err?.message || 'Unable to load Google Drive files' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      const account = String(formData.get('account') || '');
      const parentId = String(formData.get('parentId') || '').trim();
      const advisorKey = resolveGmailAdvisorKey(session, account);

      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Missing file' }, { status: 400 });
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: 'File exceeds 10 MB limit' }, { status: 400 });
      }

      const client = await getDriveClientForAdvisor(advisorKey);
      if (!client || !client.capabilities.drive) {
        return NextResponse.json(
          { needsReconnect: true, error: 'Google Drive permission is not enabled yet.' },
          { status: 403 }
        );
      }

      const rootFolder = await ensurePortalRootFolder(client.drive, advisorKey);
      const targetParent = parentId || rootFolder.id;
      const buffer = Buffer.from(await file.arrayBuffer());

      const created = await client.drive.files.create({
        requestBody: {
          name: file.name || `upload-${Date.now()}`,
          parents: [targetParent],
        },
        media: {
          mimeType: file.type || 'application/octet-stream',
          body: Readable.from(buffer),
        },
        fields: 'id, name, mimeType, size, modifiedTime, webViewLink, webContentLink',
      });

      return NextResponse.json({ ok: true, file: created.data }, { status: 201 });
    }

    const body = await req.json().catch(() => ({}));
    const advisorKey = resolveGmailAdvisorKey(session, body.account);
    const client = await getDriveClientForAdvisor(advisorKey);
    if (!client || !client.capabilities.drive) {
      return NextResponse.json(
        { needsReconnect: true, error: 'Google Drive permission is not enabled yet.' },
        { status: 403 }
      );
    }

    const rootFolder = await ensurePortalRootFolder(client.drive, advisorKey);

    if (body.action === 'createFolder') {
      const folderName = String(body.folderName || '').trim();
      if (!folderName) {
        return NextResponse.json({ error: 'Folder name is required' }, { status: 400 });
      }
      const created = await client.drive.files.create({
        requestBody: {
          name: folderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [body.parentId || rootFolder.id],
        },
        fields: 'id, name, webViewLink',
      });
      return NextResponse.json({ ok: true, folder: created.data }, { status: 201 });
    }

    if (body.action === 'shareWithPartner') {
      const partner = getPartnerAdvisor(advisorKey);
      const targetId = body.folderId || rootFolder.id;
      await client.drive.permissions.create({
        fileId: targetId,
        sendNotificationEmail: false,
        requestBody: {
          role: 'writer',
          type: 'user',
          emailAddress: partner.email,
        },
      });
      return NextResponse.json({ ok: true, sharedWith: partner.email }, { status: 200 });
    }

    return NextResponse.json({ error: 'Unsupported Drive action' }, { status: 400 });
  } catch (err: any) {
    console.error('POST /api/google/drive error:', err);
    return NextResponse.json(
      { error: err?.message || 'Google Drive operation failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const fileId = searchParams.get('fileId');
    const advisorKey = resolveGmailAdvisorKey(session, searchParams.get('account'));

    if (!fileId) {
      return NextResponse.json({ error: 'Missing fileId' }, { status: 400 });
    }

    const client = await getDriveClientForAdvisor(advisorKey);
    if (!client || !client.capabilities.drive) {
      return NextResponse.json(
        { needsReconnect: true, error: 'Google Drive permission is not enabled yet.' },
        { status: 403 }
      );
    }

    await client.drive.files.update({
      fileId,
      requestBody: { trashed: true },
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err: any) {
    console.error('DELETE /api/google/drive error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to delete file' }, { status: 500 });
  }
}

