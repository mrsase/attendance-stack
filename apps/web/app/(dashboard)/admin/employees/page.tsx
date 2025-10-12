import { prisma } from '@repo/db';
import { getCurrentUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';
import EmployeeContractForm, { EmployeeContract, CalendarOption } from '@/components/admin/EmployeeContractForm';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const me = await getCurrentUser();
  const allowed = !!me && hasAnyRole(me, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);
  if (!allowed || !me) {
    return <p className="text-sm text-red-600">You do not have access to employee contracts.</p>;
  }

  const [employees, calendars] = await Promise.all([
    prisma.user.findMany({
      where: { orgId: me.orgId },
      select: {
        id: true,
        name: true,
        email: true,
        department: { select: { name: true } },
        annualLeaveAllowanceMinutes: true,
        carryOverLeaveMinutes: true,
        CalendarAssignment: {
          select: { calendarId: true },
          where: { isPrimary: true },
          take: 1,
        },
      },
      orderBy: [{ name: 'asc' }, { email: 'asc' }],
    }),
    prisma.workCalendar.findMany({
      where: { orgId: me.orgId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const employeeContracts: EmployeeContract[] = employees.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    department: u.department?.name ?? null,
    annualLeaveAllowanceMinutes: u.annualLeaveAllowanceMinutes,
    carryOverLeaveMinutes: u.carryOverLeaveMinutes,
    calendarId: u.CalendarAssignment[0]?.calendarId ?? null,
  }));

  const calendarOptions: CalendarOption[] = calendars.map((cal) => ({ id: cal.id, name: cal.name }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Employee contracts</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage annual leave allowances, carry-over balances, and calendar assignments for each employee.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {employeeContracts.map((employee) => (
          <EmployeeContractForm key={employee.id} user={employee} calendars={calendarOptions} />
        ))}
      </div>
    </div>
  );
}
