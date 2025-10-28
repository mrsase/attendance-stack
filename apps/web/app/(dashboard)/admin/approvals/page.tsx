'use client';

import { useEffect, useState } from 'react';

type Row = {
  id: string;
  type: 'HOURLY' | 'DAILY';
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  startAt: string;
  endAt: string;
  reason?: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string | null; department?: { name?: string | null } };
};

export default function Page() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch('/api/approvals/leave?scope=company', { cache: 'no-store' });
    if (res.ok) {
      const j = await res.json();
      setRows(j.items as Row[]);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function decide(id: string, action: 'APPROVE'|'REJECT') {
    const note = action === 'REJECT' ? prompt('Optional note for reject?') ?? undefined : undefined;
    const res = await fetch(`/api/leave/${id}/decision`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, note }),
    });
    if (!res.ok) { alert('Decision failed'); return; }
    load();
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Approve requests</h1>
      <p className="mt-1 text-sm text-gray-600">Company-wide pending leave requests.</p>

      <div className="mt-4">
        {loading ? (
          <p className="text-sm text-gray-600">Loading…</p>
        ) : !rows.length ? (
          <p className="text-sm text-gray-600">No pending requests.</p>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {rows.map((r) => (
                <CompanyApprovalCard key={r.id} row={r} onDecide={decide} />
              ))}
            </div>
            <div className="hidden overflow-hidden rounded-xl border border-gray-200 md:block">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
                  <tr>
                    <th className="px-3 py-2">Employee</th>
                    <th className="px-3 py-2">Dept</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">From</th>
                    <th className="px-3 py-2">To</th>
                    <th className="px-3 py-2">Reason</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="px-3 py-2">{r.user.name ?? r.user.email}</td>
                      <td className="px-3 py-2">{r.user.department?.name ?? '—'}</td>
                      <td className="px-3 py-2">{r.type}</td>
                      <td className="px-3 py-2 font-mono">{new Date(r.startAt).toISOString().slice(0,16).replace('T',' ')}</td>
                      <td className="px-3 py-2 font-mono">{new Date(r.endAt).toISOString().slice(0,16).replace('T',' ')}</td>
                      <td className="px-3 py-2">{r.reason ?? '—'}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => decide(r.id,'APPROVE')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-700">Approve</button>
                          <button onClick={() => decide(r.id,'REJECT')} className="rounded-lg bg-rose-600 px-3 py-1.5 text-white hover:bg-rose-700">Reject</button>
                        </div>
                      </td>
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

function CompanyApprovalCard({ row, onDecide }: { row: Row; onDecide: (id: string, action: 'APPROVE'|'REJECT') => void }) {
  const from = new Date(row.startAt).toISOString().slice(0, 16).replace('T', ' ');
  const to = new Date(row.endAt).toISOString().slice(0, 16).replace('T', ' ');
  const owner = row.user.name ?? row.user.email ?? 'Unknown user';

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-900">{owner}</p>
          <p className="text-xs text-gray-500">{row.user.department?.name ?? 'No department'}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onDecide(row.id, 'APPROVE')}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Approve
          </button>
          <button
            onClick={() => onDecide(row.id, 'REJECT')}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
          >
            Reject
          </button>
        </div>
      </div>
      <dl className="mt-3 space-y-1.5 text-sm text-gray-600">
        <div className="flex items-center justify-between">
          <dt>Type</dt>
          <dd className="font-medium text-gray-900">{row.type}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt>From</dt>
          <dd className="font-mono text-gray-900">{from}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt>To</dt>
          <dd className="font-mono text-gray-900">{to}</dd>
        </div>
        <div className="space-y-1">
          <dt>Reason</dt>
          <dd className="text-gray-900">{row.reason ?? '—'}</dd>
        </div>
      </dl>
    </div>
  );
}
