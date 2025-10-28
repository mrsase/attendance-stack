'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import FancyTimeInput, { type FancyTimeQuickAction } from '@/components/ui/FancyTimeInput';

const WEEKDAYS = [
  { label: 'Sat', value: 6 },
  { label: 'Sun', value: 0 },
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
];

const START_TIME_PRESETS: FancyTimeQuickAction[] = [
  { label: '08:00', value: '08:00' },
  { label: '09:00', value: '09:00' },
  { label: '10:00', value: '10:00' },
];

const END_TIME_PRESETS: FancyTimeQuickAction[] = [
  { label: '16:00', value: '16:00' },
  { label: '17:00', value: '17:00' },
  { label: '18:00', value: '18:00' },
];

function sanitizeTime(value: string, fallback: string): string {
  if (!value) return fallback;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallback;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return fallback;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export default function CalendarForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Tehran');
  const [weekendDays, setWeekendDays] = useState<number[]>([4, 5]);
  const [autoCloseThuFri, setAutoCloseThuFri] = useState(true);
  const [workingStart, setWorkingStart] = useState('09:00');
  const [workingEnd, setWorkingEnd] = useState('17:00');
  const [template, setTemplate] = useState<'IR_DEFAULT' | 'EMPTY'>('IR_DEFAULT');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function toggleWeekend(day: number) {
    if (autoCloseThuFri && (day === 4 || day === 5)) return;
    setWeekendDays((prev) => (prev.includes(day) ? prev.filter((x) => x !== day) : [...prev, day]));
  }

  function handleTemplateChange(next: 'IR_DEFAULT' | 'EMPTY') {
    setTemplate(next);
    if (next === 'IR_DEFAULT') {
      setWorkingStart('09:00');
      setWorkingEnd('17:00');
      setWeekendDays([4, 5]);
      setAutoCloseThuFri(true);
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMsg(null);
    setErr(null);

    const start = sanitizeTime(workingStart, workingStart);
    const end = sanitizeTime(workingEnd, workingEnd);

    const [startHoursRaw = 'NaN', startMinutesRaw = 'NaN'] = start.split(':');
    const [endHoursRaw = 'NaN', endMinutesRaw = 'NaN'] = end.split(':');
    const startHours = Number(startHoursRaw);
    const startMinutes = Number(startMinutesRaw);
    const endHours = Number(endHoursRaw);
    const endMinutes = Number(endMinutesRaw);

    if (
      Number.isNaN(startHours) ||
      Number.isNaN(startMinutes) ||
      Number.isNaN(endHours) ||
      Number.isNaN(endMinutes) ||
      startHours > 23 ||
      startMinutes > 59 ||
      endHours > 23 ||
      endMinutes > 59
    ) {
      setErr('Working hours must be between 00:00 and 23:59.');
      setLoading(false);
      return;
    }
    if (startHours * 60 + startMinutes >= endHours * 60 + endMinutes) {
      setErr('Day end must be later than day start.');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/calendars', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name,
          timezone,
          weekendDays,
          template,
          workingStart: start,
          workingEnd: end,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Failed to create calendar');
      }
      const j = await res.json();
      setMsg('Created');
      router.push(`/admin/calendars/${j.id}`);
      router.refresh();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create calendar';
      setErr(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4">
      <div>
        <label className="mb-1 block text-sm font-medium">Name</label>
        <input
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Timezone</label>
        <input
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
          placeholder="Asia/Tehran"
          required
        />
        <p className="mt-1 text-xs text-gray-500">IANA timezone (e.g., Asia/Tehran).</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FancyTimeInput
          label="Working day start"
          className="w-full"
          value={workingStart}
          onChange={(value) => setWorkingStart(sanitizeTime(value, workingStart))}
          minuteStep={5}
          quickActions={START_TIME_PRESETS}
        />
        <FancyTimeInput
          label="Working day end"
          className="w-full"
          value={workingEnd}
          onChange={(value) => setWorkingEnd(sanitizeTime(value, workingEnd))}
          minuteStep={5}
          quickActions={END_TIME_PRESETS}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Weekend days</label>
        <label className="mb-2 inline-flex items-center gap-2 text-xs text-gray-600">
          <input
            type="checkbox"
            checked={autoCloseThuFri}
            onChange={(event) => {
              setAutoCloseThuFri(event.target.checked);
              if (event.target.checked) {
                setWeekendDays((prev) => Array.from(new Set([...prev, 4, 5])));
              }
            }}
          />
          Automatically close Thursdays & Fridays
        </label>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => (
            <label key={day.value} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={weekendDays.includes(day.value)}
                onChange={() => toggleWeekend(day.value)}
                disabled={autoCloseThuFri && (day.value === 4 || day.value === 5)}
              />
              {day.label} ({day.value})
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Template</label>
        <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center">
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="template"
              checked={template === 'IR_DEFAULT'}
              onChange={() => handleTemplateChange('IR_DEFAULT')}
            />
            Iran default (Sat–Wed working, Thu/Fri closed)
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="template"
              checked={template === 'EMPTY'}
              onChange={() => handleTemplateChange('EMPTY')}
            />
            Empty (set rules manually after creation)
          </label>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          disabled={loading}
          className="rounded-lg bg-gray-900 px-4 py-2 text-white hover:bg-black disabled:opacity-60"
        >
          {loading ? 'Creating…' : 'Create calendar'}
        </button>
        {msg && <span className="text-sm rounded bg-green-50 px-3 py-2 text-green-700">{msg}</span>}
        {err && <span className="text-sm rounded bg-red-50 px-3 py-2 text-red-700">{err}</span>}
      </div>
    </form>
  );
}
