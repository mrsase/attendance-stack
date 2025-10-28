import { prisma } from '@repo/db';
import { getCurrentUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';
import UserRoleManager, { type UserRoleSummary } from '@/components/admin/UserRoleManager';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const me = await getCurrentUser();
  const allowed = !!me && hasAnyRole(me, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);
  if (!allowed || !me) {
    return <p className="text-sm text-red-600">You do not have access to manage roles.</p>;
  }

  const [users, departments] = await Promise.all([
    prisma.user.findMany({
      where: { orgId: me.orgId },
      select: {
        id: true,
        name: true,
        email: true,
        department: { select: { name: true } },
        roles: {
          select: {
            id: true,
            role: true,
            departmentId: true,
            department: { select: { name: true } },
          },
          orderBy: { role: 'asc' },
        },
      },
      orderBy: [{ name: 'asc' }, { email: 'asc' }],
    }),
    prisma.department.findMany({
      where: { orgId: me.orgId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const summaries: UserRoleSummary[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    department: u.department?.name ?? null,
    assignments: u.roles.map((r) => ({
      id: r.id,
      role: r.role,
      departmentId: r.departmentId,
      departmentName: r.department?.name ?? null,
    })),
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Access control</h1>
        <p className="mt-1 text-sm text-slate-600">
          Assign or revoke roles for teammates. Changes apply immediately across desktop and mobile navigation.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {summaries.map((user) => (
          <UserRoleManager key={user.id} user={user} departments={departments} />
        ))}
      </div>
    </div>
  );
}
