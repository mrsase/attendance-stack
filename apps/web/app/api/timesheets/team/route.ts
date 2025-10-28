import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { requireUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';
import { dailyTimesheet, parseISOYMD } from '@/lib/timesheet';
import { getLeaveBalanceForUsers } from '@/lib/leave';

export async function GET(req: Request) {
  try {
    const me = await requireUser();
    if (!me.departmentId) return NextResponse.json({ error: 'no_department' }, { status: 400 });

    const canTeam = hasAnyRole(me, [ROLE.DIRECTOR, ROLE.MANAGER, ROLE.HR_MANAGER, ROLE.IT_MANAGER, ROLE.SUPER_ADMIN], me.departmentId);
    if (!canTeam) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

    const url = new URL(req.url);
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');

    if (!from || !to) return NextResponse.json({ error: 'bad_range' }, { status: 400 });
    let fy, fm, fd, ty, tm, td;
    try { [fy,fm,fd] = parseISOYMD(from); [ty,tm,td] = parseISOYMD(to); } catch { return NextResponse.json({ error: 'bad_range' }, { status: 400 }); }

    const start = new Date(Date.UTC(fy, fm-1, fd));
    const end = new Date(Date.UTC(ty, tm-1, td));
    const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    if (days <= 0 || days > 62) return NextResponse.json({ error: 'range_limit' }, { status: 400 });

    const team = await prisma.user.findMany({
      where: { orgId: me.orgId, departmentId: me.departmentId },
      select: { id: true, name: true, email: true },
      orderBy: [{ name: 'asc' }, { email: 'asc' }],
    });

    const dayIsos = Array.from({ length: days }, (_, i) =>
      new Date(start.getTime() + i * 86400000).toISOString().slice(0,10)
    );

    const leaveBalances = await getLeaveBalanceForUsers(
      team.map((u) => u.id),
      fy
    );

    const users = [];
    for (const u of team) {
      let expected = 0;
      let actual = 0;
      let late = 0;
      let overtime = 0;
      const rows = [];
      for (const iso of dayIsos) {
        const r = await dailyTimesheet(u.id, me.orgId, iso);
        expected += r.expectedMinutes;
        actual += r.actualMinutes;
        late += r.lateMinutes ?? 0;
        overtime += r.overtimeMinutes ?? 0;
        rows.push(r);
      }
      const leave = leaveBalances.get(u.id);
      users.push({
        id: u.id,
        name: u.name,
        email: u.email,
        totals: {
          expected,
          actual,
          delta: actual - expected,
          lateMinutes: late,
          overtimeMinutes: overtime,
        },
        leaveBalance: leave
          ? {
              allowanceMinutes: leave.allowanceMinutes,
              carryOverMinutes: leave.carryOverMinutes,
              usedMinutes: leave.usedMinutes,
              remainingMinutes: leave.remainingMinutes,
            }
          : null,
        rows,
      });
    }

    return NextResponse.json({ ok: true, from, to, departmentId: me.departmentId, users });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'unauthorized') {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
