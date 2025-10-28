'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import FancyDateInput, { type FancyDateQuickAction } from '@/components/ui/FancyDateInput';

type TSRow = {
  day: string;
  expectedMinutes: number;
  actualMinutes: number;
  deltaMinutes: number;
  lateMinutes?: number;
  overtimeMinutes?: number;
  sessions: { start: string; end: string }[];
};
type UserTS = {
  id: string;
  name: string | null;
  email: string | null;
  totals: { expected: number; actual: number; delta: number; lateMinutes?: number; overtimeMinutes?: number };
  rows: TSRow[];
  leaveBalance?: {
    allowanceMinutes: number;
    carryOverMinutes: number;
    usedMinutes: number;
    remainingMinutes: number;
  } | null;
};

function mins(mins: number) {
  const sign = mins < 0 ? '-' : '';
  const m = Math.abs(mins);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${sign}${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(base: Date, days: number) {
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

const QUICK_FROM: FancyDateQuickAction[] = [
  { label: 'Today', value: () => formatDate(new Date()) },
  { label: '7 days ago', value: () => formatDate(addDays(new Date(), -6)) },
  { label: '14 days ago', value: () => formatDate(addDays(new Date(), -13)) },
  { label: 'Start of month', value: () => {
    const now = new Date();
    return formatDate(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
  } },
];

const QUICK_TO: FancyDateQuickAction[] = [
  { label: 'Today', value: () => formatDate(new Date()) },
  { label: 'End of month', value: () => {
    const now = new Date();
    return formatDate(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)));
  } },
];

export default function Page() {
  const [from, setFrom] = useState(() => formatDate(addDays(new Date(), -13)));
  const [to, setTo] = useState(() => formatDate(new Date()));
  const [users, setUsers] = useState<UserTS[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    if (!from || !to) {
      setUsers([]);
      setLoading(false);
      return;
    }
    try {
      const qs = new URLSearchParams({ from, to });
      const res = await fetch(`/api/timesheets/team?${qs.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        const errorPayload = (await res.json().catch(() => ({ error: 'load_failed' }))) as { error?: string };
        throw new Error(errorPayload.error || 'load_failed');
      }
      const data: unknown = await res.json();
      if (data && typeof data === 'object' && 'users' in data && Array.isArray((data as { users: unknown[] }).users)) {
        setUsers((data as { users: UserTS[] }).users);
      } else {
        setUsers([]);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load';
      setErr(message);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => {
    let expected = 0;
    let actual = 0;
    let late = 0;
    let overtime = 0;
    for (const u of users) {
      expected += u.totals.expected;
      actual += u.totals.actual;
      late += u.totals.lateMinutes ?? 0;
      overtime += u.totals.overtimeMinutes ?? 0;
    }
    return { expected, actual, delta: actual - expected, late, overtime };
  }, [users]);

  return (
    <>
      <h1 className="text-xl font-semibold">Team timesheets</h1>
      <p className="mt-1 text-sm text-gray-600">Quick overview of your team’s time for the selected range.</p>

      <div className="mt-4 grid w-full gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <FancyDateInput
          label="From"
          className="w-full"
          value={from}
          onChange={(value) => setFrom(value)}
          quickActions={QUICK_FROM}
        />
        <FancyDateInput
          label="To"
          className="w-full"
          value={to}
          onChange={(value) => setTo(value)}
          quickActions={QUICK_TO}
        />
        <div className="flex items-end">
          <button
            onClick={() => load()}
            disabled={!from || !to || loading}
            className="h-12 rounded-xl bg-gray-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-black disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm">
        <span>Expected: <b>{mins(totals.expected)}</b></span>
        <span>Actual: <b>{mins(totals.actual)}</b></span>
        <span>Delta: <b className={totals.delta >= 0 ? 'text-emerald-700' : 'text-rose-700'}>{mins(totals.delta)}</b></span>
        <span>Late: <b className={totals.late > 0 ? 'text-rose-600' : ''}>{mins(totals.late)}</b></span>
        <span>Overtime: <b className={totals.overtime > 0 ? 'text-emerald-700' : ''}>{mins(totals.overtime)}</b></span>
      </div>

      {err && <p className="mt-3 text-sm text-rose-600">{err}</p>}

      {!users.length && !err ? (
        <p className="mt-4 text-sm text-gray-600">No users found.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {users.map((user) => {
            const leave = user.leaveBalance;
            return (
              <details key={user.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-slate-900">
                  <span>{user.name ?? user.email ?? user.id.slice(0, 8)}</span>
                  <span className={`text-sm ${user.totals.delta >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{mins(user.totals.delta)}</span>
                </summary>
                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <div className="flex justify-between"><span>Expected</span><span className="font-medium text-slate-900">{mins(user.totals.expected)}</span></div>
                  <div className="flex justify-between"><span>Actual</span><span className="font-medium text-slate-900">{mins(user.totals.actual)}</span></div>
                  <div className="flex justify-between"><span>Late</span><span className="text-rose-600">{mins(user.totals.lateMinutes ?? 0)}</span></div>
                  <div className="flex justify-between"><span>Overtime</span><span className="text-emerald-700">{mins(user.totals.overtimeMinutes ?? 0)}</span></div>
                  <div className="flex justify-between"><span>Leave remaining</span><span className={leave && leave.remainingMinutes > 0 ? 'text-emerald-700' : 'text-rose-600'}>{leave ? mins(leave.remainingMinutes) : '—'}</span></div>
                </div>
                <div className="mt-3 space-y-2 text-xs text-slate-500">
                  {user.rows.map((row) => (
                    <div key={row.day} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center justify-between text-sm font-medium text-slate-900">
                        <span className="font-mono">{row.day}</span>
                        <span className={row.deltaMinutes >= 0 ? 'text-emerald-700' : 'text-rose-700'}>{mins(row.deltaMinutes)}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-3 text-slate-600">
                        <span>Expected: <b className="text-slate-900">{mins(row.expectedMinutes)}</b></span>
                        <span>Actual: <b className="text-slate-900">{mins(row.actualMinutes)}</b></span>
                        <span>Late: <b className="text-rose-600">{mins(row.lateMinutes ?? 0)}</b></span>
                        <span>Overtime: <b className="text-emerald-700">{mins(row.overtimeMinutes ?? 0)}</b></span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {row.sessions.length ? (
                          row.sessions.map((session, index) => (
                            <span key={index} className="rounded bg-white px-2 py-0.5 font-mono text-slate-700">
                              {session.start.slice(11, 16)}–{session.end.slice(11, 16)}
                            </span>
                          ))
                        ) : (
                          <span>No sessions</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </>
  );
}
