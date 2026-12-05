import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import {
  getGoogleRedirectUri,
  getWorkspaceCapabilities,
  isGoogleOAuthConfigured,
  resolveGmailAdvisorKey,
} from '@/lib/googleWorkspace';
import { kv_getAllGmailConnections } from '@/lib/kv';

export async function GET(req: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const connections = await kv_getAllGmailConnections();
  const activeAdvisorKey = resolveGmailAdvisorKey(session, null);

  return NextResponse.json(
    {
      configured: isGoogleOAuthConfigured(),
      redirectUri: getGoogleRedirectUri(req),
      activeAdvisorKey,
      connections: {
        mark: {
          connected: Boolean(connections.mark?.refreshToken),
          email: connections.mark?.email || 'mark@davisgarnettsells.com',
          connectedAt: connections.mark?.connectedAt || null,
          capabilities: getWorkspaceCapabilities(connections.mark),
        },
        rachael: {
          connected: Boolean(connections.rachael?.refreshToken),
          email: connections.rachael?.email || 'rachael@davisgarnettsells.com',
          connectedAt: connections.rachael?.connectedAt || null,
          capabilities: getWorkspaceCapabilities(connections.rachael),
        },
      },
    },
    { status: 200 }
  );
}

