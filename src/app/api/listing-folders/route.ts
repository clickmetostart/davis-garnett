import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { kv_getListingFolders, kv_setListingFolders } from '@/lib/kv';

export async function GET() {
  try {
    const folders = await kv_getListingFolders();
    return NextResponse.json(folders, { status: 200 });
  } catch (error) {
    console.error('Error fetching listing folders:', error);
    return NextResponse.json(['Website Featured', 'Website Normal'], { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    if (!body.folder || typeof body.folder !== 'string' || !body.folder.trim()) {
      return NextResponse.json({ error: 'Folder name is required' }, { status: 400 });
    }

    const newFolder = body.folder.trim();
    const folders = await kv_getListingFolders();

    if (!folders.includes(newFolder)) {
      folders.push(newFolder);
      await kv_setListingFolders(folders);
    }

    return NextResponse.json({ message: 'Success', folders }, { status: 201 });
  } catch (error) {
    console.error('Error adding listing folder:', error);
    return NextResponse.json({ message: 'Error' }, { status: 500 });
  }
}
