import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { z } from 'zod';
import { verifyPassword } from '@/lib/password';
import { issueSession, COOKIE_NAME } from '@/lib/session';

const Body = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const COOKIE_SECURE_OVERRIDE = (() => {
  const fromEnv = process.env.AUTH_COOKIE_SECURE;
  if (typeof fromEnv === 'string') {
    const lowered = fromEnv.toLowerCase();
    if (lowered === 'true') return true;
    if (lowered === 'false') return false;
  }
  return null;
})();

const COOKIE_SECURE_DEFAULT = process.env.NODE_ENV === 'production';

function isSecureRequest(req: Request) {
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    const firstProto = forwardedProto.split(',')[0]?.trim();
    if (firstProto) return firstProto === 'https';
  }

  const forwardedHeader = req.headers.get('forwarded');
  if (forwardedHeader) {
    const match = forwardedHeader.match(/proto=([^;]+)/i);
    if (match?.[1]) {
      const proto = match[1].split(',')[0]?.trim();
      if (proto) return proto === 'https';
    }
  }

  try {
    return new URL(req.url).protocol === 'https:';
  } catch (error) {
    console.warn('[web][auth/login] failed to parse request URL for secure detection', error);
  }

  return COOKIE_SECURE_DEFAULT;
}

export async function POST(req: Request) {
  console.log('[web][auth/login] incoming request');
  const body = await req.json().catch(() => null);
  const parsed = Body.safeParse(body);
  if (!parsed.success) {
    console.log('[web][auth/login] invalid payload', body);
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const { email, password } = parsed.data;
  console.log('[web][auth/login] lookup user', email);
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.passwordHash) {
    console.log('[web][auth/login] user not found or missing password', email);
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) {
    console.log('[web][auth/login] password mismatch', email);
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const { token, expiresAt } = await issueSession(user.id, req);

  const res = NextResponse.json({
    ok: true,
    user: { id: user.id, email: user.email, name: user.name },
  });

  // Set cookie on the response (read-only cookies() cannot be mutated)
  const secure = COOKIE_SECURE_OVERRIDE ?? isSecureRequest(req);

  res.cookies.set({
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    expires: expiresAt,
  });

  console.log('[web][auth/login] success', { email: user.email, id: user.id });
  return res;
}
