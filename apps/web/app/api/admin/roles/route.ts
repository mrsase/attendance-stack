import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { z } from 'zod';
import { requireUser } from '@/lib/session';
import { requireAnyRole, ROLE } from '@/lib/rbac';

const RoleEnum = z.enum([
  ROLE.SUPER_ADMIN,
  ROLE.IT_MANAGER,
  ROLE.HR_MANAGER,
  ROLE.DIRECTOR,
  ROLE.MANAGER,
  ROLE.EMPLOYEE,
  ROLE.CEO,
]);

const Body = z.object({
  userId: z.string().min(1),
  role: RoleEnum,
  departmentId: z.string().min(1).optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    requireAnyRole(actor, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
    }

    const { userId, role, departmentId: rawDepartmentId } = parsed.data;
    const departmentId = rawDepartmentId ? rawDepartmentId : null;

    const user = await prisma.user.findFirst({
      where: { id: userId, orgId: actor.orgId },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'user_not_found' }, { status: 404 });
    }

    if (departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: departmentId, orgId: actor.orgId },
        select: { id: true },
      });
      if (!dept) {
        return NextResponse.json({ error: 'department_not_found' }, { status: 404 });
      }
    }

    const existing = await prisma.roleAssignment.findFirst({
      where: {
        userId,
        role,
        departmentId,
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json({ error: 'duplicate_role' }, { status: 409 });
    }

    const created = await prisma.roleAssignment.create({
      data: {
        userId,
        role,
        departmentId,
      },
      include: {
        department: { select: { name: true } },
      },
    });

    return NextResponse.json({
      ok: true,
      assignment: {
        id: created.id,
        role: created.role,
        departmentId: created.departmentId,
        departmentName: created.department?.name ?? null,
      },
    });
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
