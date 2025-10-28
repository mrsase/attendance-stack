import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/session';

export async function GET() {
  const user = await getCurrentUser();
  console.log('[web][auth/me]', user ? { id: user.id, email: user.email } : 'unauthenticated');
  if (!user) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({
    authenticated: true,
    user: { id: user.id, email: user.email, name: user.name, roles: user.roles },
  });
}
