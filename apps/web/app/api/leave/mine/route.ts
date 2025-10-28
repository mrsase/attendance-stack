import { NextResponse } from 'next/server';
import { prisma } from '@repo/db';
import { requireUser } from '@/lib/session';
import { getLeaveBalance } from '@/lib/leave';

export async function GET() {
  try {
    const user = await requireUser();
    const [items, balance] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          type: true,
          status: true,
          startAt: true,
          endAt: true,
          reason: true,
          decidedAt: true,
          decisionNote: true,
        },
      }),
      getLeaveBalance(user.id),
    ]);
    return NextResponse.json({ ok: true, requests: items, balance });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'unauthorized') {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
