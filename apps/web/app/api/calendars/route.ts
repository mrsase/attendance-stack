import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { z } from 'zod';
import { requireUser } from '@/lib/session';
import { requireAnyRole, ROLE } from '@/lib/rbac';
import { hhmmToMinutes } from '@/lib/time';

function ensureThuFriClosed(days: number[]) {
  const set = new Set(days);
  set.add(4);
  set.add(5);
  return Array.from(set).sort((a, b) => a - b);
}

const CreateBody = z.object({
  name: z.string().min(2).max(80),
  timezone: z.string().default('Asia/Tehran'),
  weekendDays: z.array(z.number().int().min(0).max(6)).default([4, 5]),
  template: z.enum(['IR_DEFAULT', 'EMPTY']).default('IR_DEFAULT'),
  workingStart: z.string().default('09:00'),
  workingEnd: z.string().default('17:00'),
});

export async function GET() {
  try {
    const user = await requireUser();
    requireAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);

    const calendars = await prisma.workCalendar.findMany({
      where: { orgId: user.orgId },
      orderBy: { name: 'asc' },
      select: {
        id: true, name: true, timezone: true, weekendDays: true, createdAt: true, updatedAt: true,
        _count: { select: { rules: true, assignments: true } },
      },
    });

    return NextResponse.json({ ok: true, calendars });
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

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    requireAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);

    const payload = await req.json().catch(() => ({}));
    const parsed = CreateBody.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });

    const { name, timezone, weekendDays, template, workingStart, workingEnd } = parsed.data;
    const weekend = ensureThuFriClosed(weekendDays);

    const startMin = hhmmToMinutes(workingStart);
    const endMin = hhmmToMinutes(workingEnd);

    if (startMin == null || endMin == null || startMin >= endMin) {
      return NextResponse.json({ error: 'invalid_hours' }, { status: 400 });
    }

    const created = await prisma.workCalendar.create({
      data: {
        orgId: user.orgId,
        name,
        timezone,
        weekendDays: weekend,
        rules: {
          create:
            template === 'IR_DEFAULT'
              ? Array.from({ length: 7 }).map((_, weekday) =>
                  weekend.includes(weekday) ? { weekday, isOff: true } : { weekday, isOff: false, startMin, endMin }
                )
              : Array.from({ length: 7 }).map((_, weekday) => ({ weekday, isOff: true })),
        },
      },
      select: { id: true },
    });

    return NextResponse.json({ ok: true, id: created.id });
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
    const code = (error as { code?: unknown }).code;
    if (code === 'P2002') {
      return NextResponse.json({ error: 'duplicate_name' }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
