import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { findUserByEmailOrAlias, kv_getUsers, kv_setUsers } from '@/lib/kv';
import { escapeHtml, sendEmail, wrapDavisGarnettEmail } from '@/lib/mail';
import { PORTAL_CONFIG } from '@/lib/portalConfig';

const ADMIN_ROLES = new Set([
  'Super Admin',
  'System Admin',
  'Primary Owner',
  'Super User Admin',
]);

export async function GET() {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const users = await kv_getUsers();
    const safeUsers = users.map((u: any) => {
      const { password, ...safeUser } = u;
      return safeUser;
    });
    return NextResponse.json({ users: safeUsers });
  } catch (error) {
    console.error('GET /api/users error:', error);
    return NextResponse.json({ error: 'Failed to load team members' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const users = await kv_getUsers();
    const matchedCurrent = findUserByEmailOrAlias(users, session.email);
    const isAdmin =
      ADMIN_ROLES.has(session.role) ||
      (matchedCurrent && ADMIN_ROLES.has(matchedCurrent.role));

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Only Admins can invite new team members.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }
    if (findUserByEmailOrAlias(users, email)) {
      return NextResponse.json(
        { error: 'A team member with this email already exists.' },
        { status: 400 }
      );
    }

    const tempPassword =
      String(body.password || '').trim() ||
      `DG${Math.random().toString(36).slice(2, 8)}!`;

    const newUser = {
      id: `u_${Date.now()}`,
      firstName: String(body.firstName || '').trim(),
      lastName: String(body.lastName || '').trim(),
      email,
      phone: String(body.phone || '').trim(),
      role: String(body.role || 'Advisor'),
      status: String(body.status || 'Active'),
      password: tempPassword,
      joined: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    users.push(newUser);
    await kv_setUsers(users);

    // Send real welcome email (non-blocking)
    const loginUrl = `${PORTAL_CONFIG.siteUrl}/login`;
    const html = wrapDavisGarnettEmail({
      heading: 'Welcome to the Davis & Garnett Portal',
      subheading: 'Your Team Login Details',
      bodyHtml: `
        <p style="margin:0 0 12px;">Hi ${escapeHtml(newUser.firstName || 'there')},</p>
        <p style="margin:0 0 12px;">${escapeHtml(session.displayName)} added you to the Davis &amp; Garnett Command Center (${escapeHtml(newUser.role)}).</p>
        <p style="margin:0 0 6px;"><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p style="margin:0 0 14px;"><strong>Temporary Password:</strong> <code>${escapeHtml(tempPassword)}</code></p>
      `,
      ctaLabel: 'Sign In to Portal',
      ctaUrl: loginUrl,
    });
    await sendEmail({
      to: email,
      subject: 'Your Davis & Garnett Portal Login',
      html,
    }).catch((err) => console.warn('Invite email failed:', err));

    const { password, ...safeUser } = newUser;
    return NextResponse.json({ ...safeUser, tempPassword }, { status: 201 });
  } catch (error) {
    console.error('POST /api/users error:', error);
    return NextResponse.json({ error: 'Failed to invite team member' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const users = await kv_getUsers();
    const matchedCurrent = findUserByEmailOrAlias(users, session.email);
    const isAdmin =
      ADMIN_ROLES.has(session.role) ||
      (matchedCurrent && ADMIN_ROLES.has(matchedCurrent.role));

    const body = await request.json();
    const id = body.id || matchedCurrent?.id;
    const updates = body.updates || {};

    let index = users.findIndex((u: any) => u.id === id);
    if (index === -1 && updates.email) {
      const byAlias = findUserByEmailOrAlias(users, updates.email);
      if (byAlias) index = users.findIndex((u: any) => u.id === byAlias.id);
    }

    if (index === -1) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const isSelf = matchedCurrent && users[index].id === matchedCurrent.id;
    if (!isSelf && !isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden. You can only edit your own profile.' },
        { status: 403 }
      );
    }

    if (
      users[index].role === 'Super Admin' &&
      updates.role &&
      updates.role !== 'Super Admin'
    ) {
      return NextResponse.json(
        { error: 'Cannot demote the root Super Admin' },
        { status: 403 }
      );
    }

    users[index] = { ...users[index], ...updates };
    await kv_setUsers(users);

    const { password, ...safeUser } = users[index];
    return NextResponse.json(safeUser);
  } catch (error) {
    console.error('PUT /api/users error:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const users = await kv_getUsers();
    const matchedCurrent = findUserByEmailOrAlias(users, session.email);
    const isAdmin =
      ADMIN_ROLES.has(session.role) ||
      (matchedCurrent && ADMIN_ROLES.has(matchedCurrent.role));

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden. Only Admins can remove team members.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const index = users.findIndex((u: any) => u.id === id);
    if (index === -1) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (users[index].role === 'Super Admin') {
      return NextResponse.json(
        { error: 'Cannot remove Super Admin.' },
        { status: 403 }
      );
    }
    users.splice(index, 1);
    await kv_setUsers(users);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/users error:', error);
    return NextResponse.json({ error: 'Failed to remove user' }, { status: 500 });
  }
}
