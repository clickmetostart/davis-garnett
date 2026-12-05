import { NextResponse } from 'next/server';
import { kv_getLeads, kv_setLeads } from '@/lib/kv';
import { syncLeadToGoogleContacts } from '@/lib/googleWorkspace';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: paramId } = await params;
    const leads = await kv_getLeads();
    const lead = leads.find((l: any) => String(l.id) === String(paramId));
    if (!lead) {
      return NextResponse.json({ message: 'Lead not found' }, { status: 404 });
    }
    return NextResponse.json({ lead }, { status: 200 });
  } catch (error) {
    console.error('Error fetching lead:', error);
    return NextResponse.json({ message: 'Error' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: paramId } = await params;
    const body = await req.json();

    const leads = await kv_getLeads();
    const leadIndex = leads.findIndex((l: any) => String(l.id) === String(paramId));
    if (leadIndex === -1) {
      return NextResponse.json({ message: 'Lead not found' }, { status: 404 });
    }

    leads[leadIndex] = { ...leads[leadIndex], ...body };
    await kv_setLeads(leads);

    if (leads[leadIndex].email || leads[leadIndex].phone) {
      await syncLeadToGoogleContacts(leads[leadIndex]).catch((err) =>
        console.warn('Google Contacts sync skipped:', err)
      );
    }

    return NextResponse.json({ message: 'Success', lead: leads[leadIndex] }, { status: 200 });
  } catch (error) {
    console.error('Error updating lead:', error);
    return NextResponse.json({ message: 'Error' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: paramId } = await params;

    const leads = await kv_getLeads();
    const filteredLeads = leads.filter((l: any) => String(l.id) !== String(paramId));
    if (leads.length === filteredLeads.length) {
      return NextResponse.json({ message: 'Lead not found' }, { status: 404 });
    }

    await kv_setLeads(filteredLeads);
    return NextResponse.json({ message: 'Deleted' }, { status: 200 });
  } catch (error) {
    console.error('Error deleting lead:', error);
    return NextResponse.json({ message: 'Error' }, { status: 500 });
  }
}
