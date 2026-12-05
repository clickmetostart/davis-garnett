import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getAgentSession } from '@/lib/auth';
import { kv_getBrandAssets, kv_saveMedia, kv_setBrandAssets } from '@/lib/kv';

const BASE_DIR = path.join(process.cwd(), 'public', 'dashboard-assets');

function normalizeFolder(p?: string | null): string {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.\.+/g, '');
}

function getSafeDiskPath(subPath: string) {
  const safeRel = path.normalize(subPath).replace(/^(\.\.(\/|\\|$))+/, '');
  return path.join(BASE_DIR, safeRel);
}

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const subPath = normalizeFolder(searchParams.get('path'));

    // 1. Read bundled public/dashboard-assets entries (read-only safe on Vercel)
    const diskAssets: any[] = [];
    try {
      const targetDir = subPath ? getSafeDiskPath(subPath) : BASE_DIR;
      const files = await fs.readdir(targetDir, { withFileTypes: true });
      for (const dirent of files) {
        const filePath = path.join(/*turbopackIgnore: true*/ targetDir, dirent.name);
        const stats = await fs.stat(/*turbopackIgnore: true*/ filePath);
        const isDirectory = dirent.isDirectory();
        diskAssets.push({
          id: dirent.name,
          name: dirent.name,
          url: isDirectory ? null : `/dashboard-assets/${subPath ? `${subPath}/` : ''}${dirent.name}`,
          size: isDirectory ? 0 : stats.size,
          createdAt: stats.mtime.toISOString(),
          type: isDirectory ? 'folder' : path.extname(dirent.name).substring(1) || 'file',
          isDirectory,
          source: 'bundled',
        });
      }
    } catch {
      // Directory may only exist in KV
    }

    // 2. Merge KV-backed folders & uploaded files
    const kvStore = await kv_getBrandAssets();
    const seenNames = new Set(diskAssets.map((a) => a.name.toLowerCase()));

    for (const fPath of kvStore.folders || []) {
      const norm = normalizeFolder(fPath);
      const prefix = subPath ? `${subPath}/` : '';
      if (!norm.startsWith(prefix)) continue;
      const rest = norm.slice(prefix.length);
      if (!rest || rest.includes('/')) continue;
      if (!seenNames.has(rest.toLowerCase())) {
        seenNames.add(rest.toLowerCase());
        diskAssets.push({
          id: `kv-folder-${norm}`,
          name: rest,
          url: null,
          size: 0,
          createdAt: new Date().toISOString(),
          type: 'folder',
          isDirectory: true,
          source: 'kv',
        });
      }
    }

    for (const f of kvStore.files || []) {
      if (normalizeFolder(f.folder) !== subPath) continue;
      diskAssets.push({
        id: f.id,
        name: f.name,
        url: f.url,
        size: f.size,
        createdAt: f.createdAt,
        type: f.type,
        isDirectory: false,
        source: 'kv',
      });
    }

    diskAssets.sort((a, b) => {
      if (a.isDirectory && !b.isDirectory) return -1;
      if (!a.isDirectory && b.isDirectory) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return NextResponse.json(diskAssets);
  } catch (error) {
    console.error('Failed to read assets', error);
    return NextResponse.json({ error: 'Failed to read assets' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const action = formData.get('action');
    const subPath = normalizeFolder(formData.get('path') as string);
    const kvStore = await kv_getBrandAssets();

    if (action === 'createFolder') {
      const folderName = String(formData.get('folderName') || '').trim();
      if (!folderName) {
        return NextResponse.json({ error: 'Folder name required' }, { status: 400 });
      }
      const safeName = folderName.replace(/[^a-zA-Z0-9.\-_ ]/g, '_');
      const fullFolder = subPath ? `${subPath}/${safeName}` : safeName;
      if (!kvStore.folders.includes(fullFolder)) {
        kvStore.folders.push(fullFolder);
        await kv_setBrandAssets(kvStore);
      }
      return NextResponse.json({ success: true, folder: fullFolder });
    }

    if (action === 'addPlaceholder') {
      const srcPlaceholder = path.join(
        process.cwd(),
        'public',
        'placeholders',
        'dg-brand-placeholder.webp'
      );
      const customName = (
        (formData.get('filename') as string) || 'dg-brand-placeholder.webp'
      ).replace(/[^a-zA-Z0-9.\-_]/g, '_');
      const buf = await fs.readFile(srcPlaceholder);
      const mediaId = `asset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await kv_saveMedia({
        id: mediaId,
        mimeType: 'image/webp',
        base64: buf.toString('base64'),
        filename: customName,
        source: 'upload',
        createdAt: new Date().toISOString(),
      });
      const url = `/api/media/${mediaId}`;
      kvStore.files.unshift({
        id: mediaId,
        name: customName,
        folder: subPath,
        url,
        size: buf.length,
        type: 'webp',
        createdAt: new Date().toISOString(),
      });
      await kv_setBrandAssets(kvStore);
      return NextResponse.json({ success: true, url, filename: customName });
    }

    const file = formData.get('file') as File;
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const customFilename = (formData.get('customFilename') as string) || file.name;
    const filename = customFilename.replace(/[^a-zA-Z0-9.\-_ ]/g, '_');
    const ext = path.extname(filename).substring(1).toLowerCase() || 'bin';
    const mediaId = `asset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    await kv_saveMedia({
      id: mediaId,
      mimeType: file.type || 'application/octet-stream',
      base64: buffer.toString('base64'),
      filename,
      source: 'upload',
      createdAt: new Date().toISOString(),
    });

    const url = `/api/media/${mediaId}`;
    kvStore.files.unshift({
      id: mediaId,
      name: filename,
      folder: subPath,
      url,
      size: buffer.length,
      type: ext,
      createdAt: new Date().toISOString(),
    });
    await kv_setBrandAssets(kvStore);

    return NextResponse.json({ success: true, url, filename });
  } catch (error) {
    console.error('Error in assets POST', error);
    return NextResponse.json({ error: 'Failed to upload asset' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id, filename, currentPath, newPath } = await req.json();
    const targetFolder = normalizeFolder(newPath);
    const fromFolder = normalizeFolder(currentPath);
    const kvStore = await kv_getBrandAssets();

    const idx = kvStore.files.findIndex(
      (f) => (id && f.id === id) || (f.name === filename && normalizeFolder(f.folder) === fromFolder)
    );
    if (idx === -1) {
      return NextResponse.json(
        { error: 'Bundled site files are read-only; uploaded files can be moved across folders.' },
        { status: 400 }
      );
    }

    kvStore.files[idx].folder = targetFolder;
    if (targetFolder && !kvStore.folders.includes(targetFolder)) {
      kvStore.folders.push(targetFolder);
    }
    await kv_setBrandAssets(kvStore);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error moving asset', error);
    return NextResponse.json({ error: 'Failed to move file' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id, filename, path: subPath } = await req.json();
    const folder = normalizeFolder(subPath);
    const kvStore = await kv_getBrandAssets();

    const fullFolder = folder ? `${folder}/${filename}` : filename;
    const beforeFiles = kvStore.files.length;
    const beforeFolders = kvStore.folders.length;

    kvStore.files = kvStore.files.filter(
      (f) => !((id && f.id === id) || (f.name === filename && normalizeFolder(f.folder) === folder))
    );
    kvStore.folders = kvStore.folders.filter(
      (fl) => fl !== fullFolder && !fl.startsWith(`${fullFolder}/`)
    );

    if (
      kvStore.files.length === beforeFiles &&
      kvStore.folders.length === beforeFolders
    ) {
      return NextResponse.json(
        { error: 'Bundled website files cannot be deleted here.' },
        { status: 400 }
      );
    }

    await kv_setBrandAssets(kvStore);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting asset', error);
    return NextResponse.json({ error: 'Failed to delete asset' }, { status: 500 });
  }
}
