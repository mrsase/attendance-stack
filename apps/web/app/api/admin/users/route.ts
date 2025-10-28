import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { requireUser } from '@/lib/session';
import { requireAnyRole, ROLE } from '@/lib/rbac';

export async function GET() {
  try {
    const user = await requireUser(); // 401 if not signed in
    requireAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER]); // 403 if lacks roles

    const count = await prisma.user.count();
    // Keep payload minimal for now
    return NextResponse.json({ ok: true, count });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'unauthorized') {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    const status = typeof (error as { status?: number }).status === 'number'
      ? (error as { status?: number }).status
      : undefined;
    if (status === 403) {
      const needed = (error as { needed?: unknown }).needed;
      return NextResponse.json({ error: 'forbidden', need: needed }, { status: 403 });
    }
    console.error(error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
