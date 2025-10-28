'use client';

import { useMemo, useState } from 'react';
import { minutesToHHMM, hhmmToMinutes } from '@/lib/time';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DISPLAY_ORDER = [6, 0, 1, 2, 3, 4, 5] as const;

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, idx) => idx);
const MINUTE_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export type Rule = {
  weekday: number;
  isOff: boolean;
  startMin: number | null;
  endMin: number | null;
};

function sanitizeTime(value: string, fallback: string): string {
  if (!value) return fallback;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallback;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return fallback;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export default function RulesEditor({ initial }: { initial: Rule[] }) {
  const initialWorking = useMemo(() => {
    for (const weekday of DISPLAY_ORDER) {
      const found = initial.find((r) => r.weekday === weekday && !r.isOff && r.startMin != null && r.endMin != null);
      if (found) return found;
    }
    return undefined;
  }, [initial]);

  const [defaultStart, setDefaultStart] = useState(() => sanitizeTime(minutesToHHMM(initialWorking?.startMin ?? 9 * 60) || '09:00', '09:00'));
  const [defaultEnd, setDefaultEnd] = useState(() => sanitizeTime(minutesToHHMM(initialWorking?.endMin ?? 17 * 60) || '17:00', '17:00'));

  const [rows, setRows] = useState(() =>
    Array.from({ length: 7 }).map((_, i) => {
      const found = initial.find((r) => r.weekday === i);
      if (found) return { ...found };
      if (i === 4 || i === 5) {
        return { weekday: i, isOff: true, startMin: null, endMin: null };
      }
      const start = hhmmToMinutes(defaultStart) ?? 9 * 60;
      const end = hhmmToMinutes(defaultEnd) ?? 17 * 60;
      return { weekday: i, isOff: false, startMin: start, endMin: end };
    })
  );

  function toggle(weekday: number) {
    setRows((prev) =>
      prev.map((rule) => {
        if (rule.weekday !== weekday) return rule;
        if (weekday === 4 || weekday === 5) {
          return { ...rule, isOff: true, startMin: null, endMin: null };
        }
        if (rule.isOff) {
          const start = hhmmToMinutes(defaultStart) ?? 9 * 60;
          const end = hhmmToMinutes(defaultEnd) ?? 17 * 60;
          return { ...rule, isOff: false, startMin: start, endMin: end };
        }
        return { ...rule, isOff: true, startMin: null, endMin: null };
      })
    );
  }

  function updateStart(weekday: number, value: string) {
    setRows((prev) =>
      prev.map((rule) => (rule.weekday === weekday ? { ...rule, startMin: hhmmToMinutes(value) } : rule))
    );
  }

  function updateEnd(weekday: number, value: string) {
    setRows((prev) =>
      prev.map((rule) => (rule.weekday === weekday ? { ...rule, endMin: hhmmToMinutes(value) } : rule))
    );
  }

  function applyDefaultToWorkingDays() {
    const start = hhmmToMinutes(defaultStart);
    const end = hhmmToMinutes(defaultEnd);
    if (start == null || end == null || start >= end) {
      return;
    }
    setRows((prev) =>
      prev.map((rule) =>
        rule.isOff || rule.weekday === 4 || rule.weekday === 5
          ? rule
          : { ...rule, startMin: start, endMin: end }
      )
    );
  }

  const payload = rows.map((rule) => ({
    weekday: rule.weekday,
    isOff: rule.isOff || rule.weekday === 4 || rule.weekday === 5,
    start: rule.isOff || rule.weekday === 4 || rule.weekday === 5 ? null : minutesToHHMM(rule.startMin ?? hhmmToMinutes(defaultStart) ?? 9 * 60),
    end: rule.isOff || rule.weekday === 4 || rule.weekday === 5 ? null : minutesToHHMM(rule.endMin ?? hhmmToMinutes(defaultEnd) ?? 17 * 60),
  }));

  return (
    <>
      <input type="hidden" name="rulesJson" value={JSON.stringify(payload)} />
      <div className="space-y-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <h3 className="text-sm font-semibold text-slate-700">Default working window</h3>
          <p className="mt-1 text-xs text-slate-500">
            These times apply automatically when you enable a weekday. Thursdays and Fridays remain closed for compliance.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-xs font-medium text-slate-600">
              Day start
              <input
                type="time"
                value={defaultStart}
                onChange={(event) => setDefaultStart(sanitizeTime(event.target.value, defaultStart))}
                className="mt-1 w-32 rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Day end
              <input
                type="time"
                value={defaultEnd}
                onChange={(event) => setDefaultEnd(sanitizeTime(event.target.value, defaultEnd))}
                className="mt-1 w-32 rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <button
              type="button"
              onClick={applyDefaultToWorkingDays}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-white"
            >
              Apply to working days
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
              <tr>
                <th className="px-3 py-2">Weekday</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Start</th>
                <th className="px-3 py-2">End</th>
              </tr>
            </thead>
            <tbody>
              {DISPLAY_ORDER.map((weekday) => {
                const rule = rows.find((r) => r.weekday === weekday);
                if (!rule) return null;
                const isWeekend = weekday === 4 || weekday === 5;
                const isOff = rule.isOff || isWeekend;
                const defaultStartValue = minutesToHHMM(hhmmToMinutes(defaultStart) ?? 9 * 60) ?? '09:00';
                const defaultEndValue = minutesToHHMM(hhmmToMinutes(defaultEnd) ?? 17 * 60) ?? '17:00';
                const startValue = isOff ? defaultStartValue : minutesToHHMM(rule.startMin ?? hhmmToMinutes(defaultStart) ?? 9 * 60) ?? defaultStartValue;
                const endValue = isOff ? defaultEndValue : minutesToHHMM(rule.endMin ?? hhmmToMinutes(defaultEnd) ?? 17 * 60) ?? defaultEndValue;
                const [startHoursRaw, startMinutesRaw] = startValue.split(':');
                const [endHoursRaw, endMinutesRaw] = endValue.split(':');
                const startHours = Number(startHoursRaw);
                const startMinutes = Number(startMinutesRaw);
                const endHours = Number(endHoursRaw);
                const endMinutes = Number(endMinutesRaw);
                return (
                  <tr key={weekday} className="border-t">
                    <td className="px-3 py-2">{WEEKDAY_LABELS[weekday]} ({weekday})</td>
                    <td className="px-3 py-2">
                      <label className="inline-flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={!isOff}
                          onChange={() => toggle(weekday)}
                          disabled={isWeekend}
                        />
                        {isOff ? 'Off' : 'Working'}
                      </label>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <select
                          disabled={isOff}
                          value={Number.isFinite(startHours) ? startHours : 9}
                          onChange={(event) => {
                            const hour = Number(event.target.value);
                            const minute = Number.isFinite(startMinutes) ? startMinutes : 0;
                            const next = `${String(Number.isFinite(hour) ? hour : 9).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
                            updateStart(weekday, next);
                          }}
                          className="w-20 rounded border border-gray-300 px-2 py-1 text-sm disabled:bg-gray-100"
                        >
                          {HOUR_OPTIONS.map((hourOption) => (
                            <option key={hourOption} value={hourOption}>{String(hourOption).padStart(2, '0')}</option>
                          ))}
                        </select>
                        <span className="text-slate-400">:</span>
                        <select
                          disabled={isOff}
                          value={Number.isFinite(startMinutes) ? startMinutes : 0}
                          onChange={(event) => {
                            const minute = Number(event.target.value);
                            const hour = Number.isFinite(startHours) ? startHours : 9;
                            const next = `${String(hour).padStart(2, '0')}:${String(Number.isFinite(minute) ? minute : 0).padStart(2, '0')}`;
                            updateStart(weekday, next);
                          }}
                          className="w-20 rounded border border-gray-300 px-2 py-1 text-sm disabled:bg-gray-100"
                        >
                          {MINUTE_OPTIONS.map((minuteOption) => (
                            <option key={minuteOption} value={minuteOption}>{String(minuteOption).padStart(2, '0')}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <select
                          disabled={isOff}
                          value={Number.isFinite(endHours) ? endHours : 17}
                          onChange={(event) => {
                            const hour = Number(event.target.value);
                            const minute = Number.isFinite(endMinutes) ? endMinutes : 0;
                            const next = `${String(Number.isFinite(hour) ? hour : 17).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
                            updateEnd(weekday, next);
                          }}
                          className="w-20 rounded border border-gray-300 px-2 py-1 text-sm disabled:bg-gray-100"
                        >
                          {HOUR_OPTIONS.map((hourOption) => (
                            <option key={hourOption} value={hourOption}>{String(hourOption).padStart(2, '0')}</option>
                          ))}
                        </select>
                        <span className="text-slate-400">:</span>
                        <select
                          disabled={isOff}
                          value={Number.isFinite(endMinutes) ? endMinutes : 0}
                          onChange={(event) => {
                            const minute = Number(event.target.value);
                            const hour = Number.isFinite(endHours) ? endHours : 17;
                            const next = `${String(hour).padStart(2, '0')}:${String(Number.isFinite(minute) ? minute : 0).padStart(2, '0')}`;
                            updateEnd(weekday, next);
                          }}
                          className="w-20 rounded border border-gray-300 px-2 py-1 text-sm disabled:bg-gray-100"
                        >
                          {MINUTE_OPTIONS.map((minuteOption) => (
                            <option key={minuteOption} value={minuteOption}>{String(minuteOption).padStart(2, '0')}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
