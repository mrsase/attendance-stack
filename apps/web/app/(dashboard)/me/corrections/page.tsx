'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import FancyDateTimeInput from '@/components/ui/FancyDateTimeInput';
import type { FancyDateQuickAction } from '@/components/ui/FancyDateInput';
import type { FancyTimeQuickAction } from '@/components/ui/FancyTimeInput';

type EventRow = { id: string; type: 'CLOCK_IN'|'CLOCK_OUT'; at: string; source: 'WEB'|'MOBILE'|'KIOSK'; withinGeofence: boolean|null; };
type CorrRow = {
  id: string;
  action: 'ADD'|'UPDATE'|'DELETE';
  status: 'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED';
  proposedType: 'CLOCK_IN'|'CLOCK_OUT'|null;
  proposedAt: string|null;
  proposedNote: string|null;
  targetEventId: string|null;
  decidedAt: string|null;
  decisionNote: string|null;
};

const ACTIONS = ['ADD', 'UPDATE', 'DELETE'] as const;
const EVENT_TYPES = ['CLOCK_IN', 'CLOCK_OUT'] as const;

type Action = (typeof ACTIONS)[number];
type EventType = (typeof EVENT_TYPES)[number];

const isAction = (value: string): value is Action => ACTIONS.includes(value as Action);
const isEventType = (value: string): value is EventType => EVENT_TYPES.includes(value as EventType);

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatTime(date: Date) {
  return date.toISOString().slice(11, 16);
}

function addMinutes(base: Date, minutes: number) {
  const copy = new Date(base.getTime());
  copy.setMinutes(copy.getMinutes() + minutes);
  return copy;
}

function addDays(base: Date, days: number) {
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function roundToStep(date: Date, stepMinutes: number) {
  const step = Math.max(1, stepMinutes);
  const ms = step * 60000;
  return new Date(Math.round(date.getTime() / ms) * ms);
}


export default function Page() {
  const [action, setAction] = useState<Action>('ADD');
  const [targetId, setTargetId] = useState<string>('');
  const [proposedType, setProposedType] = useState<EventType>('CLOCK_IN');
  const [proposedAt, setProposedAt] = useState(''); // YYYY-MM-DDTHH:MM (UTC)
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string|null>(null);
  const [ok, setOk] = useState<string|null>(null);

  const [recent, setRecent] = useState<EventRow[]>([]);
  const [mine, setMine] = useState<CorrRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [r1, r2] = await Promise.all([
      fetch('/api/attendance/recent?days=14', { cache: 'no-store' }),
      fetch('/api/corrections/mine', { cache: 'no-store' }),
    ]);
    if (r1.ok) {
      const j: unknown = await r1.json();
      if (j && typeof j === 'object' && 'items' in j && Array.isArray((j as { items: unknown[] }).items)) {
        setRecent((j as { items: EventRow[] }).items);
      } else {
        setRecent([]);
      }
    }
    if (r2.ok) {
      const j: unknown = await r2.json();
      if (j && typeof j === 'object' && 'items' in j && Array.isArray((j as { items: unknown[] }).items)) {
        setMine((j as { items: CorrRow[] }).items);
      } else {
        setMine([]);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const needsTarget = action !== 'ADD';
  const needsProposal = action !== 'DELETE';

  const proposedDateQuick = useMemo<FancyDateQuickAction[]>(
    () => [
      { label: 'Today', value: () => formatDate(new Date()) },
      { label: 'Yesterday', value: () => formatDate(addDays(new Date(), -1)) },
      { label: 'Last week', value: () => formatDate(addDays(new Date(), -7)) },
    ],
    []
  );

  const proposedTimeQuick = useMemo<FancyTimeQuickAction[]>(
    () => [
      { label: 'Now', value: () => formatTime(roundToStep(new Date(), 1)) },
      { label: '-15m', value: () => formatTime(roundToStep(addMinutes(new Date(), -15), 1)) },
      { label: '+15m', value: () => formatTime(roundToStep(addMinutes(new Date(), 15), 1)) },
      {
        label: 'Align with target',
        value: () => {
          const target = recent.find((row) => row.id === targetId);
          if (!target) return proposedAt.slice(11, 16) || formatTime(new Date());
          return formatTime(roundToStep(new Date(target.at), 1));
        },
      },
      { label: 'Top of hour', value: () => formatTime(roundToStep(new Date(), 60)) },
    ],
    [proposedAt, recent, targetId]
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    setOk(null);
    try {
      const res = await fetch('/api/corrections', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action,
          targetEventId: needsTarget ? targetId || undefined : undefined,
          proposedType: needsProposal ? proposedType : undefined,
          proposedAtISO: needsProposal ? proposedAt : undefined,
          note: note || undefined,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'submit_failed');
      }
      setOk('Submitted');
      setTargetId('');
      setProposedAt('');
      setNote('');
      await load();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Submit failed';
      setErr(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Attendance corrections</h1>
      <p className="mt-1 text-sm text-gray-600">Request to add/update/delete a punch. All changes require approval.</p>

      <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Action</label>
          <select
            value={action}
            onChange={(e) => {
              const next = e.target.value;
              if (isAction(next)) {
                setAction(next);
              }
            }}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="ADD">Add new punch</option>
            <option value="UPDATE">Update an existing punch</option>
            <option value="DELETE">Delete an existing punch</option>
          </select>
        </div>

        {needsTarget && (
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Target event (last 14 days)</label>
            <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2">
              <option value="">Select an event…</option>
              {recent.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.id.slice(0,8)}… • {e.type} • {new Date(e.at).toISOString().slice(0,19).replace('T',' ')}
                </option>
              ))}
            </select>
          </div>
        )}

        {needsProposal && (
          <>
            <div>
              <label className="mb-1 block text-sm font-medium">Proposed type</label>
              <select
                value={proposedType}
                onChange={(e) => {
                  const next = e.target.value;
                  if (isEventType(next)) {
                    setProposedType(next);
                  }
                }}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              >
                <option value="CLOCK_IN">CLOCK_IN</option>
                <option value="CLOCK_OUT">CLOCK_OUT</option>
              </select>
            </div>
            <div>
              <FancyDateTimeInput
                label="Proposed time (UTC)"
                className="w-full"
                value={proposedAt}
                onChange={(value) => setProposedAt(value)}
                minuteStep={1}
                dateQuickActions={proposedDateQuick}
                timeQuickActions={proposedTimeQuick}
                helper="We record this as UTC automatically."
              />
            </div>
          </>
        )}

        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium">Note (optional)</label>
          <textarea className="w-full rounded-lg border border-gray-300 px-3 py-2" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button
            disabled={
              saving || (needsTarget && !targetId) || (needsProposal && (!proposedAt || !proposedType))
            }
            className="rounded-lg bg-gray-900 px-4 py-2 text-white hover:bg-black disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {saving ? 'Submitting…' : 'Submit correction'}
          </button>
          {ok && <span className="rounded bg-green-50 px-3 py-2 text-sm text-green-700">{ok}</span>}
          {err && <span className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{err}</span>}
        </div>
      </form>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-semibold">My correction requests</h2>
        {loading ? (
          <p className="text-sm text-gray-600">Loading…</p>
        ) : !mine.length ? (
          <p className="text-sm text-gray-600">No correction requests yet.</p>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {mine.map((r) => (
                <CorrectionCard key={r.id} row={r} />
              ))}
            </div>
            <div className="hidden overflow-hidden rounded-xl border border-gray-200 md:block">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
                  <tr>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Target</th>
                    <th className="px-3 py-2">Proposed</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="px-3 py-2">{r.action}</td>
                      <td className="px-3 py-2">{r.targetEventId ? r.targetEventId.slice(0,8)+'…' : '—'}</td>
                      <td className="px-3 py-2">
                        {r.proposedType ?? '—'}{' '}
                        {r.proposedAt ? ' • ' + new Date(r.proposedAt).toISOString().slice(0,16).replace('T',' ') : ''}
                      </td>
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

function CorrectionCard({ row }: { row: CorrRow }) {
  const proposedAt = row.proposedAt ? new Date(row.proposedAt).toISOString().slice(0, 16).replace('T', ' ') : null;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-900">{row.action}</span>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{row.status}</span>
      </div>
      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex items-start justify-between">
          <dt className="text-gray-500">Target</dt>
          <dd className="font-mono text-gray-900">{row.targetEventId ? `${row.targetEventId.slice(0, 8)}…` : '—'}</dd>
        </div>
        <div className="space-y-1">
          <dt className="text-gray-500">Proposed</dt>
          <dd className="text-gray-900">
            {row.proposedType ?? '—'}
            {proposedAt ? <span className="ml-1 font-mono text-xs text-gray-500">{proposedAt}</span> : null}
          </dd>
        </div>
        <div>
          <dt className="text-gray-500">Decision note</dt>
          <dd className="text-gray-900">{row.decisionNote ?? '—'}</dd>
        </div>
      </dl>
    </div>
  );
}
