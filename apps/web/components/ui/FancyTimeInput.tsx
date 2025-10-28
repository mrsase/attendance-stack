'use client';

import { useEffect, useMemo, useState } from 'react';

export type FancyTimeQuickAction = {
  label: string;
  value: string | (() => string);
};

export type FancyTimeInputProps = {
  name?: string;
  label?: string;
  helper?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  value?: string; // HH:MM
  defaultValue?: string;
  onChange?: (value: string) => void;
  minuteStep?: number;
  quickActions?: FancyTimeQuickAction[];
};

function parseTime(value?: string) {
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes } as const;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export default function FancyTimeInput({
  name,
  label,
  helper,
  required,
  disabled,
  className,
  value,
  defaultValue,
  onChange,
  minuteStep = 5,
  quickActions,
}: FancyTimeInputProps) {
  const controlled = value !== undefined;
  const initial = parseTime(value ?? defaultValue ?? '') ?? null;

  const [hours, setHours] = useState<number | ''>(initial?.hours ?? '');
  const [minutes, setMinutes] = useState<number | ''>(initial?.minutes ?? '');

  useEffect(() => {
    if (!controlled) return;
    const parsed = parseTime(value);
    setHours(parsed?.hours ?? '');
    setMinutes(parsed?.minutes ?? '');
  }, [controlled, value]);

  const minuteOptions = useMemo(() => {
    const step = Math.max(1, Math.min(30, Math.floor(minuteStep)));
    const options: number[] = [];
    for (let m = 0; m < 60; m += step) options.push(m);
    if (typeof minutes === 'number' && !options.includes(minutes)) options.push(minutes);
    return options.sort((a, b) => a - b);
  }, [minuteStep, minutes]);

  const formatted = useMemo(() => {
    if (typeof hours !== 'number' || typeof minutes !== 'number') return '';
    return `${pad(hours)}:${pad(minutes)}`;
  }, [hours, minutes]);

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

  function handleHoursChange(next: string) {
    const numeric = next ? Number(next) : '';
    if (numeric === '' || Number.isFinite(numeric)) {
      const clamped = typeof numeric === 'number' ? Math.max(0, Math.min(23, numeric)) : numeric;
      setHours(clamped === '' ? '' : clamped);
      if (!controlled) {
        const nextFormatted = typeof clamped === 'number' && typeof minutes === 'number'
          ? `${pad(clamped)}:${pad(minutes)}`
          : '';
        onChange?.(nextFormatted);
      }
    }
  }

  function handleMinutesChange(next: string) {
    const numeric = next ? Number(next) : '';
    if (numeric === '' || Number.isFinite(numeric)) {
      const clamped = typeof numeric === 'number' ? Math.max(0, Math.min(59, numeric)) : numeric;
      setMinutes(clamped === '' ? '' : clamped);
      if (!controlled) {
        const nextFormatted = typeof hours === 'number' && typeof clamped === 'number'
          ? `${pad(hours)}:${pad(clamped)}`
          : '';
        onChange?.(nextFormatted);
      }
    }
  }

  function applyQuick(valueOrFn: string | (() => string)) {
    if (disabled) return;
    const resolved = typeof valueOrFn === 'function' ? valueOrFn() : valueOrFn;
    const parsed = parseTime(resolved);
    if (!parsed) return;
    setHours(parsed.hours);
    setMinutes(parsed.minutes);
    onChange?.(`${pad(parsed.hours)}:${pad(parsed.minutes)}`);
  }

  const actionButtons = quickActions ?? [];

  return (
    <div className={`rounded-xl border border-slate-200 bg-white/80 p-3 shadow-sm ${className ?? ''}`}>
      {label ? <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          value={hours === '' ? '' : String(hours)}
          onChange={(event) => handleHoursChange(event.target.value)}
          disabled={disabled}
          className="w-[88px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-sm focus:border-slate-500 focus:outline-none"
        >
          <option value="">Hour</option>
          {Array.from({ length: 24 }, (_, idx) => (
            <option key={idx} value={idx}>{pad(idx)}</option>
          ))}
        </select>
        <span className="text-slate-400">:</span>
        <select
          value={minutes === '' ? '' : String(minutes)}
          onChange={(event) => handleMinutesChange(event.target.value)}
          disabled={disabled}
          className="w-[88px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-sm focus:border-slate-500 focus:outline-none"
        >
          <option value="">Minute</option>
          {minuteOptions.map((minuteOption) => (
            <option key={minuteOption} value={minuteOption}>{pad(minuteOption)}</option>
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
