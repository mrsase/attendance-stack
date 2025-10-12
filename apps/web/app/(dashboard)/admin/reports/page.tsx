import { prisma } from '@repo/db';
import { getCurrentUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';
import { dailyTimesheet } from '@/lib/timesheet';
import { getLeaveBalanceForUsers } from '@/lib/leave';

function mins(total: number) {
  const sign = total < 0 ? '-' : '';
  const m = Math.abs(total);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${sign}${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export const dynamic = 'force-dynamic';

export default async function Page() {
  const me = await getCurrentUser();
  const allowed = !!me && hasAnyRole(me, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER, ROLE.DIRECTOR, ROLE.MANAGER]);
  if (!allowed || !me) {
    return <p className="text-sm text-red-600">You do not have access to reports.</p>;
  }

  const to = new Date();
  const from = new Date(to.getTime() - 13 * 86400000);
  const dayIsos = Array.from({ length: 14 }, (_, i) => new Date(from.getTime() + i * 86400000).toISOString().slice(0, 10));

  const [employees, departments] = await Promise.all([
    prisma.user.findMany({
      where: { orgId: me.orgId, isActive: true },
      select: { id: true, name: true, email: true, departmentId: true },
    }),
    prisma.department.findMany({
      where: { orgId: me.orgId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const metricsByUser = [] as {
    userId: string;
    name: string | null;
    email: string;
    departmentId: string | null;
    expected: number;
    actual: number;
    late: number;
    overtime: number;
  }[];

  for (const user of employees) {
    let expected = 0;
    let actual = 0;
    let late = 0;
    let overtime = 0;
    for (const iso of dayIsos) {
      // eslint-disable-next-line no-await-in-loop
      const row = await dailyTimesheet(user.id, me.orgId, iso);
      expected += row.expectedMinutes;
      actual += row.actualMinutes;
      late += row.lateMinutes ?? 0;
      overtime += row.overtimeMinutes ?? 0;
    }
    metricsByUser.push({
      userId: user.id,
      name: user.name,
      email: user.email,
      departmentId: user.departmentId ?? null,
      expected,
      actual,
      late,
      overtime,
    });
  }

  const leaveBalances = await getLeaveBalanceForUsers(employees.map((e) => e.id), to.getUTCFullYear());

  const companyTotals = metricsByUser.reduce(
    (acc, m) => {
      acc.expected += m.expected;
      acc.actual += m.actual;
      acc.late += m.late;
      acc.overtime += m.overtime;
      return acc;
    },
    { expected: 0, actual: 0, late: 0, overtime: 0 }
  );

  const departmentsWithMetrics = departments.map((dept) => {
    const users = metricsByUser.filter((m) => m.departmentId === dept.id);
    const totals = users.reduce(
      (acc, m) => {
        acc.expected += m.expected;
        acc.actual += m.actual;
        acc.late += m.late;
        acc.overtime += m.overtime;
        return acc;
      },
      { expected: 0, actual: 0, late: 0, overtime: 0 }
    );
    const remainingLeave = users.reduce((acc, m) => {
      const leave = leaveBalances.get(m.userId);
      return acc + (leave?.remainingMinutes ?? 0);
    }, 0);
    return {
      id: dept.id,
      name: dept.name,
      totals,
      remainingLeave,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Company report</h1>
        <p className="mt-1 text-sm text-slate-600">Last 14 days snapshot of attendance performance.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <ReportTile title="Expected" value={mins(companyTotals.expected)} subtitle="Total scheduled time" />
        <ReportTile title="Actual" value={mins(companyTotals.actual)} subtitle="Recorded attendance" />
        <ReportTile title="Late" value={mins(companyTotals.late)} subtitle="Late arrivals" tone="warn" />
        <ReportTile title="Overtime" value={mins(companyTotals.overtime)} subtitle="Overtime beyond schedule" tone="good" />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-700">By department</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          {departmentsWithMetrics.map((dept) => (
            <div key={dept.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{dept.name}</h3>
                  <p className="text-xs text-slate-500">{metricsByUser.filter((m) => m.departmentId === dept.id).length} teammates</p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <div>Expected: <span className="font-medium text-slate-900">{mins(dept.totals.expected)}</span></div>
                  <div>Actual: <span className="font-medium text-slate-900">{mins(dept.totals.actual)}</span></div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <MetricPill label="Delta" value={mins(dept.totals.actual - dept.totals.expected)} tone={dept.totals.actual - dept.totals.expected >= 0 ? 'good' : 'warn'} />
                <MetricPill label="Late" value={mins(dept.totals.late)} tone={dept.totals.late > 0 ? 'warn' : 'muted'} />
                <MetricPill label="Overtime" value={mins(dept.totals.overtime)} tone={dept.totals.overtime > 0 ? 'good' : 'muted'} />
                <MetricPill label="Leave remaining" value={mins(dept.remainingLeave)} tone={dept.remainingLeave > 0 ? 'good' : 'muted'} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ReportTile({ title, value, subtitle, tone }: { title: string; value: string; subtitle: string; tone?: 'good' | 'warn' }) {
  const toneClass = tone === 'good' ? 'text-emerald-600' : tone === 'warn' ? 'text-rose-600' : 'text-slate-900';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
      <p className={`mt-1 text-lg font-semibold ${toneClass}`}>{value}</p>
      <p className="text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function MetricPill({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'warn' | 'muted' }) {
  const toneClass = tone === 'good' ? 'text-emerald-600' : tone === 'warn' ? 'text-rose-600' : 'text-slate-600';
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`text-sm font-medium ${toneClass}`}>{value}</p>
    </div>
  );
}
