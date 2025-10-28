'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import FancyDateInput, { type FancyDateQuickAction } from '@/components/ui/FancyDateInput';
import FancyDateTimeInput from '@/components/ui/FancyDateTimeInput';
import type { FancyTimeQuickAction } from '@/components/ui/FancyTimeInput';

type Leave = {
  id: string;
  type: 'HOURLY' | 'DAILY';
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  startAt: string;
  endAt: string;
  reason?: string | null;
  decidedAt?: string | null;
  decisionNote?: string | null;
};

type LeaveBalance = {
  allowanceMinutes: number;
  carryOverMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
};

const LEAVE_TYPES = ['HOURLY', 'DAILY'] as const;
type LeaveType = (typeof LEAVE_TYPES)[number];
const isLeaveType = (value: string): value is LeaveType => LEAVE_TYPES.includes(value as LeaveType);

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatDateTime(date: Date) {
  return date.toISOString().slice(0, 16);
}

function formatTime(date: Date) {
  return date.toISOString().slice(11, 16);
}

function addDays(base: Date, days: number) {
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function addMinutes(base: Date, minutes: number) {
  const copy = new Date(base.getTime());
  copy.setMinutes(copy.getMinutes() + minutes);
  return copy;
}

function parseDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseDateTimeLocal(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function clampDailyRange(start: string, end: string) {
  if (!start || !end) return { start, end };
  if (end > start) return { start, end };
  const startDate = new Date(`${start}T00:00:00Z`);
  const next = addDays(startDate, 1);
  return { start, end: formatDate(next) };
}

function roundToStep(date: Date, stepMinutes: number) {
  const step = Math.max(1, stepMinutes);
  const ms = step * 60000;
  return new Date(Math.round(date.getTime() / ms) * ms);
}

export default function Page() {
  const [type, setType] = useState<LeaveType>('DAILY');
  const [startISO, setStartISO] = useState('');
  const [endISO, setEndISO] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const [rows, setRows] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState<LeaveBalance | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/leave/mine', { cache: 'no-store' });
    if (res.ok) {
      const data: unknown = await res.json();
      if (data && typeof data === 'object') {
        const requests = (data as { requests?: unknown }).requests;
        const balanceData = (data as { balance?: unknown }).balance;
        setRows(Array.isArray(requests) ? (requests as Leave[]) : []);
        setBalance(balanceData && typeof balanceData === 'object' ? (balanceData as LeaveBalance) : null);
      } else {
        setRows([]);
        setBalance(null);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (type === 'DAILY') {
      const nextStart = startISO ? startISO.slice(0, 10) : '';
      const nextEndRaw = endISO ? endISO.slice(0, 10) : '';
      const adjusted = clampDailyRange(nextStart, nextEndRaw);
      if (nextStart !== startISO) setStartISO(nextStart);
      if (adjusted.end !== endISO) setEndISO(adjusted.end);
    } else {
      const nextStart = startISO && startISO.length === 10 ? `${startISO}T09:00` : startISO;
      const nextEnd = endISO && endISO.length === 10 ? `${endISO}T17:00` : endISO;
      if ((nextStart ?? '') !== startISO) setStartISO(nextStart ?? '');
      if ((nextEnd ?? '') !== endISO) setEndISO(nextEnd ?? '');
    }
  }, [type, startISO, endISO]);

  useEffect(() => {
    if (type !== 'DAILY') return;
    if (!startISO) return;
    const parsed = parseDateOnly(startISO);
    if (!parsed) return;
    setEndISO((prev) => {
      const current = parseDateOnly(prev ?? '');
      if (!current || current <= parsed) {
        return formatDate(addDays(parsed, 1));
      }
      return prev ?? '';
    });
  }, [startISO, type]);

  const dailyStartQuick = useMemo<FancyDateQuickAction[]>(
    () => [
      { label: 'Today', value: () => formatDate(new Date()) },
      { label: 'Tomorrow', value: () => formatDate(addDays(new Date(), 1)) },
      { label: 'Next week', value: () => formatDate(addDays(new Date(), 7)) },
    ],
    []
  );

  const dailyEndQuick = useMemo<FancyDateQuickAction[]>(
    () => [
      {
        label: '+1 day',
        value: () => {
          const base = parseDateOnly(startISO ?? '') ?? new Date();
          return formatDate(addDays(base, 1));
        },
      },
      {
        label: '+3 days',
        value: () => {
          const base = parseDateOnly(startISO ?? '') ?? new Date();
          return formatDate(addDays(base, 3));
        },
      },
      {
        label: 'End of month',
        value: () => {
          const base = parseDateOnly(startISO ?? '') ?? new Date();
          const end = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0));
          return formatDate(end);
        },
      },
    ],
    [startISO]
  );

  const hourlyDateQuick = useMemo<FancyDateQuickAction[]>(
    () => [
      { label: 'Today', value: () => formatDate(new Date()) },
      { label: 'Tomorrow', value: () => formatDate(addDays(new Date(), 1)) },
    ],
    []
  );

  const hourlyStartTimeQuick = useMemo<FancyTimeQuickAction[]>(
    () => [
      { label: '09:00', value: '09:00' },
      { label: 'Now', value: () => formatTime(roundToStep(new Date(), 5)) },
      { label: '13:00', value: '13:00' },
    ],
    []
  );

  const hourlyEndTimeQuick = useMemo<FancyTimeQuickAction[]>(
    () => [
      { label: '+4 hours', value: () => {
        const base = parseDateTimeLocal(startISO ?? '') ?? new Date();
        return formatTime(roundToStep(addMinutes(base, 240), 5));
      } },
      { label: '17:00', value: '17:00' },
      { label: '+8 hours', value: () => {
        const base = parseDateTimeLocal(startISO ?? '') ?? new Date();
        return formatTime(roundToStep(addMinutes(base, 480), 5));
      } },
    ],
    [startISO]
  );

  useEffect(() => {
    if (type !== 'HOURLY') return;
    if (!startISO || !endISO) return;
    const start = parseDateTimeLocal(startISO);
    const end = parseDateTimeLocal(endISO);
    if (!start || !end || end > start) return;
    const adjusted = formatDateTime(addMinutes(start, 60));
    setEndISO(adjusted);
  }, [type, startISO, endISO]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    setOk(null);
    try {
      const res = await fetch('/api/leave', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, startISO, endISO, reason: reason || undefined }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        if (j.error === 'insufficient_balance') {
          throw new Error(`Insufficient balance. Remaining ${minsToLabel(j.remainingMinutes ?? 0)}.`);
        }
        throw new Error(j.error || 'submit_failed');
      }
      const j = await res.json().catch(() => ({}));
      setOk('Submitted');
      setStartISO('');
      setEndISO('');
      setReason('');
      if (typeof j.remainingMinutes === 'number') {
        setBalance((prev) =>
          prev
            ? { ...prev, remainingMinutes: j.remainingMinutes, usedMinutes: (prev.allowanceMinutes + prev.carryOverMinutes) - j.remainingMinutes }
            : prev
        );
      }
      await load();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Submit failed';
      setErr(message);
    } finally {
      setSubmitting(false);
    }
  }

  function minsToLabel(mins: number) {
    const sign = mins < 0 ? '-' : '';
    const m = Math.abs(mins);
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return `${sign}${String(h).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Request leave</h1>
      <p className="mt-1 text-sm text-gray-600">Submit hourly or daily leave for approval.</p>

      {balance && (
        <div className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Allowance</p>
            <p className="text-sm font-semibold text-slate-900">{minsToLabel(balance.allowanceMinutes)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Carry over</p>
            <p className="text-sm font-semibold text-slate-900">{minsToLabel(balance.carryOverMinutes)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Used</p>
            <p className="text-sm font-semibold text-rose-600">{minsToLabel(balance.usedMinutes)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Remaining</p>
            <p className={`text-sm font-semibold ${balance.remainingMinutes > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {minsToLabel(balance.remainingMinutes)}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Type</label>
          <select
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            value={type}
            onChange={(e) => {
              const next = e.target.value;
              if (isLeaveType(next)) {
                setType(next);
              }
            }}
          >
            <option value="DAILY">Daily</option>
            <option value="HOURLY">Hourly</option>
          </select>
        </div>
        <div>
          {type === 'DAILY' ? (
            <FancyDateInput
              label="Start date"
              className="w-full"
              value={startISO}
              onChange={(value) => setStartISO(value)}
              quickActions={dailyStartQuick}
              required
            />
          ) : (
            <FancyDateTimeInput
              label="Start"
              className="w-full"
              value={startISO}
              onChange={(value) => setStartISO(value)}
              dateQuickActions={hourlyDateQuick}
              timeQuickActions={hourlyStartTimeQuick}
              minuteStep={5}
              helper="Local UTC notation (we handle the timezone)."
            />
          )}
        </div>
        <div>
          {type === 'DAILY' ? (
            <FancyDateInput
              label="End date"
              className="w-full"
              value={endISO}
              onChange={(value) => setEndISO(value)}
              quickActions={dailyEndQuick}
              required
            />
          ) : (
            <FancyDateTimeInput
              label="End"
              className="w-full"
              value={endISO}
              onChange={(value) => setEndISO(value)}
              dateQuickActions={hourlyDateQuick}
              timeQuickActions={hourlyEndTimeQuick}
              minuteStep={5}
              helper="Must be after the start time."
            />
          )}
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium">Reason (optional)</label>
          <textarea
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why are you requesting leave?"
          />
        </div>
        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button
            disabled={submitting || !startISO || !endISO}
            className="rounded-lg bg-gray-900 px-4 py-2 text-white hover:bg-black disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {submitting ? 'Submitting…' : 'Submit'}
          </button>
          {ok && <span className="rounded bg-green-50 px-3 py-2 text-sm text-green-700">{ok}</span>}
          {err && <span className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{err}</span>}
        </div>
      </form>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-semibold">My requests</h2>
        {loading ? (
          <p className="text-sm text-gray-600">Loading…</p>
        ) : !rows.length ? (
          <p className="text-sm text-gray-600">No requests yet.</p>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {rows.map((r) => (
                <LeaveRequestCard key={r.id} row={r} />
              ))}
            </div>
            <div className="hidden overflow-hidden rounded-xl border border-gray-200 md:block">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
                  <tr>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">From</th>
                    <th className="px-3 py-2">To</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="px-3 py-2">{r.type}</td>
                      <td className="px-3 py-2 font-mono">{new Date(r.startAt).toISOString().slice(0,16).replace('T',' ')}</td>
                      <td className="px-3 py-2 font-mono">{new Date(r.endAt).toISOString().slice(0,16).replace('T',' ')}</td>
                      <td className="px-3 py-2">{r.status}</td>
                      <td className="px-3 py-2">{r.decisionNote ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function LeaveRequestCard({ row }: { row: Leave }) {
  const from = new Date(row.startAt).toISOString().slice(0, 16).replace('T', ' ');
  const to = new Date(row.endAt).toISOString().slice(0, 16).replace('T', ' ');

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-900">{row.type}</span>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{row.status}</span>
      </div>
      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex items-start justify-between">
          <dt className="text-gray-500">From</dt>
          <dd className="font-mono text-gray-900">{from}</dd>
        </div>
        <div className="flex items-start justify-between">
          <dt className="text-gray-500">To</dt>
          <dd className="font-mono text-gray-900">{to}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Decision note</dt>
          <dd className="text-gray-900">{row.decisionNote ?? '—'}</dd>
        </div>
      </dl>
    </div>
  );
}
