import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { findUserByEmailOrAlias, kv_getUsers } from '@/lib/kv';

export async function GET() {
  try {
    const session = await getAgentSession();
    if (!session) {
      return NextResponse.json({ authenticated: false, error: 'Not authenticated' }, { status: 401 });
    }

    const users = await kv_getUsers();
    const user = findUserByEmailOrAlias(users, session.email);

    if (!user) {
      return NextResponse.json({
        authenticated: true,
        user: {
          email: session.email,
          firstName: session.firstName,
          lastName: session.lastName,
          role: session.role,
          agentKey: session.agentKey,
          displayName: session.displayName,
        },
      });
    }

    const { password, ...safeUser } = user;
    return NextResponse.json({
      authenticated: true,
      user: {
        ...safeUser,
        email: safeUser.email || session.email,
        loginEmail: session.email,
        agentKey: session.agentKey,
        displayName: session.displayName,
      },
    });
  } catch (error) {
    console.error('Auth error:', error);
    return NextResponse.json({ authenticated: false, error: 'Internal server error' }, { status: 500 });
  }
}
