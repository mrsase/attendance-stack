import { prisma } from '@repo/db';
import { getCurrentUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { hashPassword } from '@/lib/password';

type RoleValue = (typeof ROLE)[keyof typeof ROLE];

const ROLE_OPTIONS: Array<{ value: RoleValue; label: string }> = [
  { value: ROLE.SUPER_ADMIN, label: 'Super admin' },
  { value: ROLE.IT_MANAGER, label: 'IT manager' },
  { value: ROLE.HR_MANAGER, label: 'HR manager' },
  { value: ROLE.DIRECTOR, label: 'Director' },
  { value: ROLE.MANAGER, label: 'Manager' },
  { value: ROLE.EMPLOYEE, label: 'Employee' },
  { value: ROLE.CEO, label: 'CEO' },
];

async function createUser(formData: FormData) {
  'use server';
  const actor = await getCurrentUser();
  if (!actor || !hasAnyRole(actor, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER])) {
    throw new Error('forbidden');
  }

  const name = String(formData.get('name') || '').trim();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  const departmentId = String(formData.get('departmentId') || '') || null;
  const calendarId = String(formData.get('calendarId') || '') || null;
  const roleValues = formData
    .getAll('roles')
    .map((value) => (typeof value === 'string' ? value : ''))
    .filter(Boolean);

  if (!name || !email || !password) {
    throw new Error('invalid_payload');
  }

  const hashed = await hashPassword(password);

  try {
    const user = await prisma.user.create({
      data: {
        orgId: actor.orgId,
        email,
        name,
        passwordHash: hashed,
        departmentId: departmentId ?? undefined,
      },
    });

    const roles = roleValues.length ? roleValues : [ROLE.EMPLOYEE];
    const scoped = new Set<RoleValue>([ROLE.MANAGER, ROLE.DIRECTOR, ROLE.EMPLOYEE]);
    await prisma.$transaction(
      roles.map((role) =>
        prisma.roleAssignment.create({
          data: {
            userId: user.id,
            role: role as RoleValue,
            departmentId: scoped.has(role as RoleValue) && departmentId ? departmentId : null,
          },
        })
      )
    );

    if (calendarId) {
      await prisma.calendarAssignment.create({
        data: {
          userId: user.id,
          calendarId,
          isPrimary: true,
        },
      });
    }
  } catch (error: unknown) {
    const code = (error as { code?: string }).code;
    if (code === 'P2002') {
      redirect('/admin/users?error=duplicate');
    }
    throw error;
  }

  revalidatePath('/admin/users');
  revalidatePath('/admin/access-control');
  redirect('/admin/users?created=1');
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; error?: string }>;
}) {
  const params = await searchParams;
  const actor = await getCurrentUser();
  const allowed = !!actor && hasAnyRole(actor, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);
  if (!allowed || !actor) {
    return <p className="text-sm text-red-600">You do not have access to manage users.</p>;
  }

  const [departments, calendars] = await Promise.all([
    prisma.department.findMany({ where: { orgId: actor.orgId }, orderBy: { name: 'asc' } }),
    prisma.workCalendar.findMany({ where: { orgId: actor.orgId }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Register user</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create a teammate, optionally assign their department, calendar, and initial roles. Passwords can be rotated by the user after sign in.
        </p>
      </div>

      {params?.created ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          User created successfully.
        </div>
      ) : null}
      {params?.error === 'duplicate' ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          A user with that email already exists.
        </div>
      ) : null}

      <form action={createUser} className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">
            Full name
            <input name="name" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" required />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Email
            <input type="email" name="email" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" required />
          </label>
        </div>

        <label className="text-xs font-medium text-slate-600">
          Temporary password
          <input type="password" name="password" minLength={8} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" required />
          <span className="mt-1 block text-[11px] text-slate-500">Minimum 8 characters. Share securely with the new user.</span>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">
            Department (optional)
            <select name="departmentId" defaultValue="" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="">No department</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            Primary calendar (optional)
            <select name="calendarId" defaultValue="" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="">No calendar</option>
              {calendars.map((cal) => (
                <option key={cal.id} value={cal.id}>
                  {cal.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className="rounded-xl border border-slate-200 p-4">
          <legend className="px-2 text-xs font-semibold text-slate-600">Assign roles</legend>
          <p className="text-[11px] text-slate-500">Employee is selected by default. Add more roles to grant additional access.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ROLE_OPTIONS.map((role) => (
              <label key={role.value} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
                <input type="checkbox" name="roles" value={role.value} defaultChecked={role.value === ROLE.EMPLOYEE} />
                {role.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex items-center gap-3">
          <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-black">Create user</button>
          <span className="text-xs text-slate-500">After first login they can update their password under Account security.</span>
        </div>
      </form>
    </div>
  );
}
