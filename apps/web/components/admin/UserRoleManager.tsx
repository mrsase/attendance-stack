'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ROLE } from '@/lib/rbac';

export type UserRoleSummary = {
  id: string;
  name: string | null;
  email: string | null;
  department: string | null;
  assignments: Array<{
    id: string;
    role: string;
    departmentId: string | null;
    departmentName: string | null;
  }>;
};

type DepartmentOption = { id: string; name: string };

const ROLE_LABEL: Record<string, string> = {
  [ROLE.SUPER_ADMIN]: 'Super admin',
  [ROLE.IT_MANAGER]: 'IT manager',
  [ROLE.HR_MANAGER]: 'HR manager',
  [ROLE.DIRECTOR]: 'Director',
  [ROLE.MANAGER]: 'Manager',
  [ROLE.EMPLOYEE]: 'Employee',
  [ROLE.CEO]: 'CEO',
};

const ROLE_OPTIONS = Object.keys(ROLE_LABEL);

export default function UserRoleManager({
  user,
  departments,
}: {
  user: UserRoleSummary;
  departments: DepartmentOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [role, setRole] = useState<string>(ROLE.EMPLOYEE);
  const [departmentId, setDepartmentId] = useState<string>('');

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const res = await fetch('/api/admin/roles', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            role,
            departmentId: departmentId ? departmentId : null,
          }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || 'Failed to add role');
        }
        setSuccess('Role added');
        router.refresh();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to add role';
        setError(message);
      }
    });
  }

  function handleRemove(id: string) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/roles/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || 'Failed to remove');
        }
        setSuccess('Role removed');
        router.refresh();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to remove role';
        setError(message);
      }
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{user.name ?? user.email}</p>
          <p className="text-xs text-slate-500">{user.email}</p>
          <p className="text-xs text-slate-500">{user.department ?? 'No home department'}</p>
        </div>
        {isPending ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
        ) : null}
      </header>

      <div className="flex flex-wrap gap-2">
        {!user.assignments.length ? (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">No roles assigned</span>
        ) : (
          user.assignments.map((assignment) => (
            <button
              key={assignment.id}
              type="button"
              onClick={() => handleRemove(assignment.id)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 hover:bg-slate-100"
            >
              <span>
                {ROLE_LABEL[assignment.role] ?? assignment.role}
                {assignment.departmentName ? ` · ${assignment.departmentName}` : ''}
              </span>
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M6 6l8 8M14 6l-8 8" />
              </svg>
            </button>
          ))
        )}
      </div>

      <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr,1fr,auto]">
        <label className="text-xs font-medium text-slate-600">
          Role
          <select
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {ROLE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABEL[value] ?? value}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Department (optional)
          <select
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">All departments</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:mt-auto">
          <button
            type="submit"
            disabled={isPending}
            className="mt-2 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-black disabled:opacity-60"
          >
            Add role
          </button>
        </div>
      </form>

      {success && <p className="text-xs text-emerald-600">{success}</p>}
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </section>
  );
}
