import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { requireUser } from '@/lib/session';
import { requireAnyRole, ROLE } from '@/lib/rbac';
import { z } from 'zod';

const Body = z.object({
  annualLeaveAllowanceMinutes: z.number().int().min(0).optional(),
  carryOverLeaveMinutes: z.number().int().min(0).optional(),
  calendarId: z.string().cuid().nullable().optional(),
});

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const me = await requireUser();
    requireAnyRole(me, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);

    const payload = await req.json().catch(() => ({}));
    const parsed = Body.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, orgId: true },
    });
    if (!target || target.orgId !== me.orgId) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    const dataToUpdate: Record<string, unknown> = {};
    if (parsed.data.annualLeaveAllowanceMinutes !== undefined) {
      dataToUpdate.annualLeaveAllowanceMinutes = parsed.data.annualLeaveAllowanceMinutes;
    }
    if (parsed.data.carryOverLeaveMinutes !== undefined) {
      dataToUpdate.carryOverLeaveMinutes = parsed.data.carryOverLeaveMinutes;
    }

    if (Object.keys(dataToUpdate).length) {
      await prisma.user.update({
        where: { id: target.id },
        data: dataToUpdate,
      });
    }

    if (parsed.data.calendarId !== undefined) {
      const calendarId = parsed.data.calendarId;
      if (calendarId === null) {
        await prisma.calendarAssignment.deleteMany({
          where: { userId: target.id },
        });
      } else {
        const calendar = await prisma.workCalendar.findUnique({
          where: { id: calendarId },
          select: { id: true, orgId: true },
        });
        if (!calendar || calendar.orgId !== me.orgId) {
          return NextResponse.json({ error: 'calendar_not_found' }, { status: 404 });
        }

        const existing = await prisma.calendarAssignment.findFirst({
          where: { userId: target.id, isPrimary: true },
        });

        if (existing) {
          if (existing.calendarId !== calendarId) {
            await prisma.calendarAssignment.update({
              where: { id: existing.id },
              data: {
                calendarId,
                effectiveFrom: null,
                effectiveTo: null,
                isPrimary: true,
              },
            });
          }
        } else {
          await prisma.calendarAssignment.create({
            data: {
              userId: target.id,
              calendarId,
              isPrimary: true,
            },
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'unauthorized') {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    const status = typeof (error as { status?: number }).status === 'number'
      ? (error as { status?: number }).status
      : undefined;
    if (status === 403) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    console.error(error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
