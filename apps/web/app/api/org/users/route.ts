import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { requireUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';

export async function GET(req: Request) {
  try {
    const me = await requireUser();
    const isOrgAdmin = hasAnyRole(me, [ROLE.HR_MANAGER, ROLE.IT_MANAGER, ROLE.SUPER_ADMIN]);
    if (!isOrgAdmin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

    const url = new URL(req.url);
    const departmentId = url.searchParams.get('departmentId') || undefined;

    const users = await prisma.user.findMany({
      where: {
        orgId: me.orgId,
        isActive: true,
        ...(departmentId ? { departmentId } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        department: { select: { id: true, name: true } },
        annualLeaveAllowanceMinutes: true,
        carryOverLeaveMinutes: true,
      },
      orderBy: [{ name: 'asc' }, { email: 'asc' }],
      take: 500,
    });

    return NextResponse.json({ ok: true, users });
  } catch (e) {
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
