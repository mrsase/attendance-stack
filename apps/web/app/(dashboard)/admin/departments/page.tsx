import { prisma } from '@repo/db';
import { getCurrentUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

async function createDepartment(formData: FormData) {
  'use server';
  const actor = await getCurrentUser();
  if (!actor || !hasAnyRole(actor, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER])) {
    throw new Error('forbidden');
  }

  const name = String(formData.get('name') || '').trim();
  if (!name) {
    redirect('/admin/departments?error=missing');
  }

  try {
    await prisma.department.create({
      data: {
        orgId: actor.orgId,
        name,
      },
    });
  } catch (error: unknown) {
    const code = (error as { code?: string }).code;
    if (code === 'P2002') {
      redirect('/admin/departments?error=duplicate');
    }
    throw error;
  }

  revalidatePath('/admin/departments');
  redirect('/admin/departments?created=1');
}

export default async function DepartmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; error?: string }>;
}) {
  const params = await searchParams;
  const actor = await getCurrentUser();
  const allowed = !!actor && hasAnyRole(actor, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);
  if (!allowed || !actor) {
    return <p className="text-sm text-red-600">You do not have access to manage departments.</p>;
  }

  const departments = await prisma.department.findMany({
    where: { orgId: actor.orgId },
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: { users: true, roleAssignments: true },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Departments</h1>
        <p className="mt-1 text-sm text-slate-600">
          Organise teams so role assignments and approvals can be scoped correctly.
        </p>
      </div>

      {params?.created ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Department created successfully.
        </div>
      ) : null}
      {params?.error === 'duplicate' ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          A department with that name already exists.
        </div>
      ) : null}

      <form action={createDepartment} className="flex max-w-xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="dept-name">
            Department name
          </label>
          <input
            id="dept-name"
            name="name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
            placeholder="e.g. Engineering"
            required
          />
        </div>
        <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-black">
          Add department
        </button>
      </form>

      {!departments.length ? (
        <p className="text-sm text-slate-600">No departments yet. Create your first one above.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {departments.map((dept) => (
            <li key={dept.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{dept.name}</h2>
                  <p className="text-xs text-slate-500">Users: {dept._count.users} • Role assignments: {dept._count.roleAssignments}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
