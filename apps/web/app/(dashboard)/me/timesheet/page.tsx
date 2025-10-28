'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import FancyDateInput, { type FancyDateQuickAction } from '@/components/ui/FancyDateInput';

type Row = {
  day: string;
  expectedMinutes: number;
  actualMinutes: number;
  deltaMinutes: number;
  sessions: { start: string; end: string }[];
  lateMinutes?: number;
  overtimeMinutes?: number;
};

function pad(n: number) { return String(n).padStart(2, '0'); }
function minsToHMM(mins: number) {
  const sign = mins < 0 ? '-' : '';
  const m = Math.abs(mins);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${sign}${pad(h)}:${pad(mm)}`;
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
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
    return formatDate(end);
  } },
];

export default function Page() {
  const [from, setFrom] = useState<string>(() => {
    const d = new Date();
    return formatDate(addDays(d, -13));
  });
  const [to, setTo] = useState<string>(() => formatDate(new Date()));
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    if (!from || !to) {
      setRows([]);
      setLoading(false);
      return;
    }
    try {
      const qs = new URLSearchParams({ from, to });
      const res = await fetch(`/api/timesheets/me?${qs.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        const j = await res.json().catch(() => ({ error: 'load_failed' })) as { error?: string };
        throw new Error(j.error || 'load_failed');
      }
      const data: unknown = await res.json();
      if (data && typeof data === 'object' && 'rows' in data && Array.isArray((data as { rows: unknown[] }).rows)) {
        setRows((data as { rows: Row[] }).rows);
      } else {
        setRows([]);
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
    const expected = rows.reduce((acc, r) => acc + r.expectedMinutes, 0);
    const actual = rows.reduce((acc, r) => acc + r.actualMinutes, 0);
    const late = rows.reduce((acc, r) => acc + (r.lateMinutes ?? 0), 0);
    const overtime = rows.reduce((acc, r) => acc + (r.overtimeMinutes ?? 0), 0);
    return { expected, actual, delta: actual - expected, late, overtime };
  }, [rows]);

  return (
    <>
      <h1 className="text-xl font-semibold">My timesheet</h1>
      <p className="mt-1 text-sm text-gray-600">Actual vs expected time per day.</p>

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
        <span>Expected: <b>{minsToHMM(totals.expected)}</b></span>
        <span>Actual: <b>{minsToHMM(totals.actual)}</b></span>
        <span>Delta: <b className={totals.delta >= 0 ? 'text-emerald-700' : 'text-rose-700'}>{minsToHMM(totals.delta)}</b></span>
        <span>Late: <b className={totals.late > 0 ? 'text-rose-600' : ''}>{minsToHMM(totals.late)}</b></span>
        <span>Overtime: <b className={totals.overtime > 0 ? 'text-emerald-700' : ''}>{minsToHMM(totals.overtime)}</b></span>
      </div>

      {err && <p className="mt-3 text-sm text-rose-600">{err}</p>}

      {!rows.length && !err ? (
        <p className="mt-4 text-sm text-gray-600">No data for this range.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {rows.map((row) => (
            <details key={row.day} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <summary className="flex cursor-pointer items-center justify-between text-sm font-medium text-slate-900">
                <span className="font-mono">{row.day}</span>
                <span className={`text-sm ${row.deltaMinutes >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{minsToHMM(row.deltaMinutes)}</span>
              </summary>
              <div className="mt-3 space-y-1 text-sm text-slate-600">
                <div className="flex justify-between"><span>Expected</span><span className="font-medium text-slate-900">{minsToHMM(row.expectedMinutes)}</span></div>
                <div className="flex justify-between"><span>Actual</span><span className="font-medium text-slate-900">{minsToHMM(row.actualMinutes)}</span></div>
                <div className="flex justify-between"><span>Late</span><span className="text-rose-600">{minsToHMM(row.lateMinutes ?? 0)}</span></div>
                <div className="flex justify-between"><span>Overtime</span><span className="text-emerald-700">{minsToHMM(row.overtimeMinutes ?? 0)}</span></div>
              </div>
              <div className="mt-3 text-xs text-slate-500">
                {row.sessions.length ? (
                  <div className="flex flex-wrap gap-2">
                    {row.sessions.map((s, i) => (
                      <span key={i} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-700">
                        {s.start.slice(11, 16)}–{s.end.slice(11, 16)} UTC
                      </span>
                    ))}
                  </div>
                ) : (
                  <span>No sessions recorded.</span>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
