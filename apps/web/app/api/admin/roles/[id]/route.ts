import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { requireUser } from '@/lib/session';
import { requireAnyRole, ROLE } from '@/lib/rbac';

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const actor = await requireUser();
    requireAnyRole(actor, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);

    const assignment = await prisma.roleAssignment.findUnique({
      where: { id },
      include: { user: { select: { orgId: true } } },
    });

    if (!assignment || assignment.user.orgId !== actor.orgId) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    await prisma.roleAssignment.delete({ where: { id: assignment.id } });
    return NextResponse.json({ ok: true });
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
