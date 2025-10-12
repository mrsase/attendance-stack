import { prisma } from '@repo/db';

export type LeaveBalance = {
  allowanceMinutes: number;
  carryOverMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
};

function startOfYearUtc(year: number) {
  return new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
}

function endOfYearUtc(year: number) {
  return new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0));
}

function clampMinutes(a: Date, b: Date, windowStart: Date, windowEnd: Date) {
  const start = Math.max(a.getTime(), windowStart.getTime());
  const end = Math.min(b.getTime(), windowEnd.getTime());
  if (start >= end) return 0;
  return Math.round((end - start) / 60000);
}

export async function getLeaveBalance(userId: string, year = new Date().getUTCFullYear()): Promise<LeaveBalance> {
  const [user] = await prisma.user.findMany({
    where: { id: userId },
    select: {
      id: true,
      annualLeaveAllowanceMinutes: true,
      carryOverLeaveMinutes: true,
    },
    take: 1,
  });
  if (!user) {
    throw new Error('user_not_found');
  }

  const balances = await getLeaveBalanceForUsers([userId], year);
  return balances.get(userId) ?? {
    allowanceMinutes: user.annualLeaveAllowanceMinutes,
    carryOverMinutes: user.carryOverLeaveMinutes,
    usedMinutes: 0,
    remainingMinutes: user.annualLeaveAllowanceMinutes + user.carryOverLeaveMinutes,
  };
}

export async function getLeaveBalanceForUsers(
  userIds: string[],
  year = new Date().getUTCFullYear()
): Promise<Map<string, LeaveBalance>> {
  if (!userIds.length) return new Map();

  const [users, leaves] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        annualLeaveAllowanceMinutes: true,
        carryOverLeaveMinutes: true,
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        userId: { in: userIds },
        status: 'APPROVED',
        startAt: { lt: endOfYearUtc(year) },
        endAt: { gt: startOfYearUtc(year) },
      },
      select: { userId: true, startAt: true, endAt: true },
    }),
  ]);

  const byUser = new Map<string, LeaveBalance>();
  for (const u of users) {
    const allowance = u.annualLeaveAllowanceMinutes;
    const carry = u.carryOverLeaveMinutes ?? 0;
    byUser.set(u.id, {
      allowanceMinutes: allowance,
      carryOverMinutes: carry,
      usedMinutes: 0,
      remainingMinutes: allowance + carry,
    });
  }

  if (!leaves.length) {
    return byUser;
  }

  const rangeStart = startOfYearUtc(year);
  const rangeEnd = endOfYearUtc(year);

  for (const leave of leaves) {
    const entry = byUser.get(leave.userId);
    if (!entry) continue;
    const used = clampMinutes(leave.startAt, leave.endAt, rangeStart, rangeEnd);
    if (used <= 0) continue;
    entry.usedMinutes += used;
  }

  for (const entry of byUser.values()) {
    const total = entry.allowanceMinutes + entry.carryOverMinutes;
    entry.remainingMinutes = Math.max(total - entry.usedMinutes, 0);
  }

  return byUser;
}
