import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getAgentSession } from '@/lib/auth';
import { kv_getAllProjects, kv_getProjectsIndex, kv_saveProject } from '@/lib/kv';
import {
  buildDemoSampleProject,
  buildStarterTemplate,
  makeId,
  PROJECT_STAGES,
  type AgentOwner,
  type ProjectDocument,
  type ProjectType,
} from '@/types/projects';

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const full = searchParams.get('full') === '1';

    if (full) {
      const fullProjects = await kv_getAllProjects();
      const index = await kv_getProjectsIndex();
      return NextResponse.json({ projects: index, fullProjects }, { status: 200 });
    }

    const projects = await kv_getProjectsIndex();
    return NextResponse.json({ projects }, { status: 200 });
  } catch (error) {
    console.error('GET /api/projects error:', error);
    return NextResponse.json({ error: 'Failed to load projects' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body.demo === true) {
      const ownerAgent: AgentOwner =
        session.agentKey === 'mark'
          ? 'mark'
          : session.agentKey === 'rachael'
          ? 'rachael'
          : 'both';
      const shareToken = crypto.randomBytes(24).toString('base64url');
      const demoProject = buildDemoSampleProject(ownerAgent, shareToken);
      await kv_saveProject(demoProject);
      return NextResponse.json({ project: demoProject }, { status: 201 });
    }

    const title = String(body.title || '').trim();
    const clientName = String(body.clientName || '').trim();

    if (!title || !clientName) {
      return NextResponse.json(
        { error: 'Project title and client name are required.' },
        { status: 400 }
      );
    }

    const type: ProjectType =
      body.type && body.type in PROJECT_STAGES ? body.type : 'residential_buyer';
    const ownerAgent: AgentOwner =
      body.ownerAgent === 'mark' || body.ownerAgent === 'rachael' || body.ownerAgent === 'both'
        ? body.ownerAgent
        : session.agentKey === 'mark'
        ? 'mark'
        : session.agentKey === 'rachael'
        ? 'rachael'
        : 'both';

    const stages = PROJECT_STAGES[type] || PROJECT_STAGES.internal;
    const contractSignedDate = body.contractSignedDate
      ? String(body.contractSignedDate).slice(0, 10)
      : undefined;

    const useStarter = body.useStarter !== false;
    const starter = useStarter
      ? buildStarterTemplate(type, ownerAgent, contractSignedDate)
      : { todoLists: [], milestones: [] };

    const now = new Date().toISOString();
    const shareToken = crypto.randomBytes(24).toString('base64url');

    const project: ProjectDocument = {
      id: makeId('proj'),
      title,
      type,
      status: 'active',
      stage: body.stage && stages.includes(body.stage) ? body.stage : stages[0],
      ownerAgent,
      linkedLeadId: body.linkedLeadId ?? undefined,
      linkedListingId: body.linkedListingId ?? undefined,
      clientName,
      clientEmail: body.clientEmail ? String(body.clientEmail).trim() : undefined,
      clientPhone: body.clientPhone ? String(body.clientPhone).trim() : undefined,
      propertyAddress: body.propertyAddress ? String(body.propertyAddress).trim() : undefined,
      contractSignedDate,
      todoLists: starter.todoLists,
      messages: [],
      milestones: starter.milestones,
      docLinks: [],
      dealTeam: [],
      callLog: [],
      recentClientActivity: [],
      access: {
        status: 'active',
        shareToken,
        pin: body.pin ? String(body.pin).trim() : undefined,
        expiresAt: body.expiresAt ? String(body.expiresAt).slice(0, 10) : undefined,
      },
      lastAgentTouchAt: now,
      createdAt: now,
      updatedAt: now,
    };

    await kv_saveProject(project);
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error('POST /api/projects error:', error);
    return NextResponse.json({ error: 'Failed to create project' }, { status: 500 });
  }
}

