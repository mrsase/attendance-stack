'use client';

import { useEffect, useMemo, useState } from 'react';

const MONTHS = [
  { value: 1, label: 'Jan' },
  { value: 2, label: 'Feb' },
  { value: 3, label: 'Mar' },
  { value: 4, label: 'Apr' },
  { value: 5, label: 'May' },
  { value: 6, label: 'Jun' },
  { value: 7, label: 'Jul' },
  { value: 8, label: 'Aug' },
  { value: 9, label: 'Sep' },
  { value: 10, label: 'Oct' },
  { value: 11, label: 'Nov' },
  { value: 12, label: 'Dec' },
];

export type FancyDateQuickAction = {
  label: string;
  value: string | (() => string);
};

export type FancyDateInputProps = {
  name?: string;
  label?: string;
  helper?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  value?: string; // controlled YYYY-MM-DD
  defaultValue?: string;
  onChange?: (value: string) => void;
  minYear?: number;
  maxYear?: number;
  yearSpan?: number;
  quickActions?: FancyDateQuickAction[];
};

function parseDate(value?: string) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  return { year, month, day } as const;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function clampDay(year: number, month: number, day: number | '') {
  if (day === '') return day;
  const max = new Date(year, month, 0).getDate();
  return Math.min(day, max);
}

export default function FancyDateInput({
  name,
  label,
  helper,
  required,
  disabled,
  className,
  value,
  defaultValue,
  onChange,
  minYear,
  maxYear,
  yearSpan = 6,
  quickActions,
}: FancyDateInputProps) {
  const controlled = value !== undefined;
  const initial = parseDate(value ?? defaultValue ?? '') ?? null;
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState<number | ''>(initial?.year ?? '');
  const [month, setMonth] = useState<number | ''>(initial?.month ?? '');
  const [day, setDay] = useState<number | ''>(initial?.day ?? '');

  useEffect(() => {
    if (!controlled) return;
    const parsed = parseDate(value);
    setYear(parsed?.year ?? '');
    setMonth(parsed?.month ?? '');
    setDay(parsed?.day ?? '');
  }, [controlled, value]);

  const resolvedYearBounds = useMemo(() => {
    const min = minYear ?? currentYear - yearSpan;
    const max = maxYear ?? currentYear + yearSpan;
    const bucket = new Set<number>();
    for (let y = min; y <= max; y += 1) bucket.add(y);
    if (typeof year === 'number') bucket.add(year);
    if (initial?.year) bucket.add(initial.year);
    return Array.from(bucket).sort((a, b) => a - b);
  }, [currentYear, yearSpan, minYear, maxYear, year, initial?.year]);

  const daysInMonth = useMemo(() => {
    if (typeof year !== 'number' || typeof month !== 'number') return [] as number[];
    const count = new Date(year, month, 0).getDate();
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [year, month]);

  const formatted = useMemo(() => {
    if (typeof year !== 'number' || typeof month !== 'number' || typeof day !== 'number') return '';
    return `${year}-${pad(month)}-${pad(day)}`;
  }, [year, month, day]);

  useEffect(() => {
    if (!controlled) return;
    if (value === formatted) return;
    if (formatted || value) {
      onChange?.(formatted);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formatted]);

  useEffect(() => {
    if (controlled) return;
    onChange?.(formatted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlled, formatted]);

  function handleYearChange(next: string) {
    const numeric = next ? Number(next) : '';
    if (numeric === '' || Number.isFinite(numeric)) {
      const clampedDay = typeof numeric === 'number' && typeof month === 'number' ? clampDay(numeric, month, day) : day;
      setYear(numeric === '' ? '' : numeric);
      setDay(clampedDay);
      if (!controlled) {
        const nextFormatted = typeof numeric === 'number' && typeof month === 'number' && typeof clampedDay === 'number'
          ? `${numeric}-${pad(month)}-${pad(clampedDay)}`
          : '';
        onChange?.(nextFormatted);
      }
    }
  }

  function handleMonthChange(next: string) {
    const numeric = next ? Number(next) : '';
    if (numeric === '' || Number.isFinite(numeric)) {
      const clampedDay = typeof year === 'number' && typeof numeric === 'number' ? clampDay(year, numeric, day) : day;
      setMonth(numeric === '' ? '' : numeric);
      setDay(clampedDay);
      if (!controlled) {
        const nextFormatted = typeof year === 'number' && typeof numeric === 'number' && typeof clampedDay === 'number'
          ? `${year}-${pad(numeric)}-${pad(clampedDay)}`
          : '';
        onChange?.(nextFormatted);
      }
    }
  }

  function handleDayChange(next: string) {
    const numeric = next ? Number(next) : '';
    if (numeric === '' || Number.isFinite(numeric)) {
      setDay(numeric === '' ? '' : numeric);
      if (!controlled) {
        const nextFormatted = typeof year === 'number' && typeof month === 'number' && typeof numeric === 'number'
          ? `${year}-${pad(month)}-${pad(numeric)}`
          : '';
        onChange?.(nextFormatted);
      }
    }
  }

  function applyQuick(valueOrFn: string | (() => string)) {
    if (disabled) return;
    const resolved = typeof valueOrFn === 'function' ? valueOrFn() : valueOrFn;
    const parsed = parseDate(resolved);
    if (!parsed) return;
    setYear(parsed.year);
    setMonth(parsed.month);
    setDay(parsed.day);
    onChange?.(`${parsed.year}-${pad(parsed.month)}-${pad(parsed.day)}`);
  }

  const actionButtons = quickActions ?? [];

  return (
    <div className={`rounded-xl border border-slate-200 bg-white/80 p-3 shadow-sm ${className ?? ''}`}>
      {label ? <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <select
          value={year === '' ? '' : String(year)}
          onChange={(event) => handleYearChange(event.target.value)}
          disabled={disabled}
          className="w-[96px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-sm focus:border-slate-500 focus:outline-none"
        >
          <option value="">Year</option>
          {resolvedYearBounds.map((optionYear) => (
            <option key={optionYear} value={optionYear}>{optionYear}</option>
          ))}
        </select>
        <select
          value={month === '' ? '' : String(month)}
          onChange={(event) => handleMonthChange(event.target.value)}
          disabled={disabled}
          className="w-[88px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-sm focus:border-slate-500 focus:outline-none"
        >
          <option value="">Month</option>
          {MONTHS.map((monthOption) => (
            <option key={monthOption.value} value={monthOption.value}>{monthOption.label}</option>
          ))}
        </select>
        <select
          value={day === '' ? '' : String(day)}
          onChange={(event) => handleDayChange(event.target.value)}
          disabled={disabled || typeof year !== 'number' || typeof month !== 'number'}
          className="w-[80px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-sm focus:border-slate-500 focus:outline-none"
        >
          <option value="">Day</option>
          {daysInMonth.map((optionDay) => (
            <option key={optionDay} value={optionDay}>{optionDay}</option>
          ))}
        </select>
      </div>
      {actionButtons.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {actionButtons.map((action) => (
            <button
              key={action.label}
              type="button"
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              onClick={() => applyQuick(action.value)}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mt-2 text-xs text-slate-500">
        <span className="font-medium text-slate-700">Selected:</span> {formatted || '—'}
        {helper ? <span className="ml-2 text-[11px] text-slate-400">{helper}</span> : null}
      </div>
      {name ? <input type="hidden" name={name} value={formatted} required={required} /> : null}
    </div>
  );
}
