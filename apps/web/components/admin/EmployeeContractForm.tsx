'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

export type EmployeeContract = {
  id: string;
  name: string | null;
  email: string;
  department?: string | null;
  annualLeaveAllowanceMinutes: number;
  carryOverLeaveMinutes: number;
  calendarId: string | null;
};

export type CalendarOption = { id: string; name: string };

function minutesToLabel(mins: number) {
  const sign = mins < 0 ? '-' : '';
  const m = Math.abs(mins);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${sign}${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export default function EmployeeContractForm({
  user,
  calendars,
}: {
  user: EmployeeContract;
  calendars: CalendarOption[];
}) {
  const router = useRouter();
  const [allowance, setAllowance] = useState(user.annualLeaveAllowanceMinutes);
  const [carryOver, setCarryOver] = useState(user.carryOverLeaveMinutes);
  const [calendarId, setCalendarId] = useState<string | null>(user.calendarId);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/users/${user.id}/contract`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            annualLeaveAllowanceMinutes: allowance,
            carryOverLeaveMinutes: carryOver,
            calendarId,
          }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || 'Failed to update');
        }
        setMessage('Updated');
        router.refresh();
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to update';
        setError(message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div>
        <p className="text-sm font-semibold text-slate-900">{user.name ?? user.email}</p>
        <p className="text-xs text-slate-500">{user.email}</p>
        <p className="text-xs text-slate-500">{user.department ?? 'Unassigned department'}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-600">
          Annual allowance (minutes)
          <input
            type="number"
            min={0}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            value={allowance}
            onChange={(e) => setAllowance(Number(e.target.value) || 0)}
          />
          <span className="text-[11px] text-slate-500">≈ {minutesToLabel(allowance)}</span>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Carry-over (minutes)
          <input
            type="number"
            min={0}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            value={carryOver}
            onChange={(e) => setCarryOver(Number(e.target.value) || 0)}
          />
          <span className="text-[11px] text-slate-500">≈ {minutesToLabel(carryOver)}</span>
        </label>
      </div>

      <label className="text-xs font-medium text-slate-600">
        Primary calendar
        <select
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          value={calendarId ?? ''}
          onChange={(e) => setCalendarId(e.target.value ? e.target.value : null)}
        >
          <option value="">No calendar</option>
          {calendars.map((cal) => (
            <option key={cal.id} value={cal.id}>
              {cal.name}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-black disabled:opacity-60"
        >
          {isPending ? 'Saving…' : 'Save changes'}
        </button>
        {message && <span className="text-xs text-emerald-600">{message}</span>}
        {error && <span className="text-xs text-rose-600">{error}</span>}
      </div>
    </div>
  );
}
