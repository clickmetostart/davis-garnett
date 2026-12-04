import { cookies } from 'next/headers';

export interface AgentSession {
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  agentKey: 'mark' | 'rachael' | 'admin';
  displayName: string;
}

export async function getAgentSession(): Promise<AgentSession | null> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('mock_session_v4');
    if (!sessionCookie?.value) return null;

    const raw = Buffer.from(sessionCookie.value, 'base64').toString('utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed || (!parsed.email && !parsed.role)) return null;

    const email = String(parsed.email || '').toLowerCase();
    const firstName = String(parsed.firstName || 'ClickMe');
    const lastName = String(parsed.lastName || '');
    const role = String(parsed.role || 'Authorized User');

    let agentKey: 'mark' | 'rachael' | 'admin' = 'admin';
    if (email.includes('davis') || firstName.toLowerCase() === 'mark') {
      agentKey = 'mark';
    } else if (email.includes('garnett') || firstName.toLowerCase() === 'rachael') {
      agentKey = 'rachael';
    }

    const displayName = [firstName, lastName].filter(Boolean).join(' ') || email;

    return {
      email,
      firstName,
      lastName,
      role,
      agentKey,
      displayName,
    };
  } catch {
    return null;
  }
}

