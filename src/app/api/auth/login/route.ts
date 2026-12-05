import { NextResponse } from 'next/server';
import { findUserByEmailOrAlias, kv_getUsers } from '@/lib/kv';

const VALID_PASSWORDS = ['Awe$omeD&G', 'Awe$omeDG', 'Awe$ome', 'D!ff!cult$$$'];

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const users = await kv_getUsers().catch(() => []);
    const matchedUser = findUserByEmailOrAlias(users, cleanEmail);

    if (matchedUser?.status === 'Suspended') {
      return NextResponse.json(
        { error: 'This account has been suspended. Please contact your administrator.' },
        { status: 403 }
      );
    }

    const passwordMatches =
      VALID_PASSWORDS.includes(password) ||
      (matchedUser?.password && matchedUser.password === password);

    if (!passwordMatches) {
      return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
    }

    let userRole = matchedUser?.role || 'Super User Admin';
    let firstName = matchedUser?.firstName || 'Click';
    let lastName = matchedUser?.lastName || 'Me';
    const userEmail = cleanEmail;
    const localPart = cleanEmail.split('@')[0] || '';

    if (
      cleanEmail === 'rachaellgarnett@gmail.com' ||
      cleanEmail === 'rachael@davisgarnettsells.com' ||
      localPart.includes('rachael') ||
      localPart.includes('garnett')
    ) {
      userRole = matchedUser?.role || 'System Admin';
      firstName = matchedUser?.firstName || 'Rachael';
      lastName = matchedUser?.lastName || 'Garnett';
    } else if (
      cleanEmail === 'msdavis118@gmail.com' ||
      cleanEmail === 'mark@davisgarnettsells.com' ||
      localPart.includes('mark') ||
      localPart.includes('davis')
    ) {
      userRole = matchedUser?.role || 'System Admin';
      firstName = matchedUser?.firstName || 'Mark';
      lastName = matchedUser?.lastName || 'Davis';
    } else if (
      cleanEmail === 'clickme.tostart@gmail.com' ||
      cleanEmail === 'nick@clickme.life' ||
      cleanEmail.includes('nick')
    ) {
      userRole = 'Super Admin';
      firstName = 'Nick';
      lastName = 'ClickMe';
    } else if (
      cleanEmail.includes('clickme') ||
      cleanEmail === 'launch@clickme.life' ||
      cleanEmail === 'admin@clickme.life'
    ) {
      userRole = 'Super Admin';
      firstName = 'Click';
      lastName = 'Me';
    } else if (!matchedUser) {
      userRole = 'Authorized User';
      firstName = localPart || 'User';
      lastName = '';
    }

    const response = NextResponse.json({
      success: true,
      user: { firstName, lastName, role: userRole },
    });

    const mockSessionData = JSON.stringify({
      email: userEmail,
      firstName,
      lastName,
      role: userRole,
    });
    const encodedSession = Buffer.from(mockSessionData).toString('base64');

    response.cookies.set('mock_session_v4', encodedSession, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
