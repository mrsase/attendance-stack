import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@repo/db';
import { requireUser } from '@/lib/session';
import { hashPassword, verifyPassword } from '@/lib/password';

const Body = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

export async function POST(req: Request) {
  try {
    const me = await requireUser();
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
    }

    const { currentPassword, newPassword } = parsed.data;

    if (!me.passwordHash) {
      return NextResponse.json({ error: 'password_not_set' }, { status: 400 });
    }

    const valid = await verifyPassword(me.passwordHash, currentPassword);
    if (!valid) {
      return NextResponse.json({ error: 'incorrect_password' }, { status: 403 });
    }

    if (currentPassword === newPassword) {
      return NextResponse.json({ error: 'password_unchanged' }, { status: 400 });
    }

    const hashed = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: me.id },
      data: { passwordHash: hashed },
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'unauthorized') {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
