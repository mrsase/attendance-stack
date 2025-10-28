import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@repo/db';
import { COOKIE_NAME, sha256 } from '@/lib/session';

const COOKIE_SECURE = (() => {
  const fromEnv = process.env.AUTH_COOKIE_SECURE;
  if (typeof fromEnv === 'string') {
    return fromEnv.toLowerCase() === 'true';
  }
  return process.env.NODE_ENV === 'production';
})();

export async function GET(req: Request) {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) {
    await prisma.session.delete({ where: { tokenHash: sha256(token) } }).catch(() => {});
  }

  const res = NextResponse.redirect(new URL('/login', req.url));
  res.cookies.set({
    name: COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    expires: new Date(0),
  });
  return res;
}
