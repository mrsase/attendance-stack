'use client';

import { useEffect, useMemo, useState } from 'react';
import FancyDateInput, { type FancyDateInputProps, type FancyDateQuickAction } from './FancyDateInput';
import FancyTimeInput, { type FancyTimeInputProps, type FancyTimeQuickAction } from './FancyTimeInput';

export type FancyDateTimeInputProps = {
  name?: string;
  label?: string;
  helper?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  value?: string; // YYYY-MM-DDTHH:MM
  defaultValue?: string;
  onChange?: (value: string) => void;
  minuteStep?: number;
  dateQuickActions?: FancyDateQuickAction[];
  timeQuickActions?: FancyTimeQuickAction[];
  dateProps?: Omit<FancyDateInputProps, 'value' | 'defaultValue' | 'onChange' | 'quickActions' | 'name' | 'label' | 'helper' | 'required' | 'disabled' | 'className'>;
  timeProps?: Omit<FancyTimeInputProps, 'value' | 'defaultValue' | 'onChange' | 'quickActions' | 'name' | 'label' | 'helper' | 'required' | 'disabled' | 'className'>;
};

function splitDateTime(value?: string) {
  if (!value) return { date: '', time: '' };
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(value);
  if (!match) return { date: '', time: '' };
  return { date: match[1], time: match[2] } as const;
}

export default function FancyDateTimeInput({
  name,
  label,
  helper,
  required,
  disabled,
  className,
  value,
  defaultValue,
  onChange,
  minuteStep,
  dateQuickActions,
  timeQuickActions,
  dateProps,
  timeProps,
}: FancyDateTimeInputProps) {
  const controlled = value !== undefined;
  const initial = splitDateTime(value ?? defaultValue ?? '');
  const [datePart, setDatePart] = useState(initial.date);
  const [timePart, setTimePart] = useState(initial.time);

  useEffect(() => {
    if (!controlled) return;
    const next = splitDateTime(value);
    setDatePart(next.date);
    setTimePart(next.time);
  }, [controlled, value]);

  const combined = useMemo(() => {
    if (!datePart || !timePart) return '';
    return `${datePart}T${timePart}`;
  }, [datePart, timePart]);

  useEffect(() => {
    if (!controlled) return;
    if (value === combined) return;
    if (combined || value) {
      onChange?.(combined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combined]);

  useEffect(() => {
    if (controlled) return;
    onChange?.(combined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlled, combined]);

  function handleDateChange(next: string) {
    setDatePart(next);
    if (!controlled) {
      onChange?.(next && timePart ? `${next}T${timePart}` : '');
    }
  }

  function handleTimeChange(next: string) {
    setTimePart(next);
    if (!controlled) {
      onChange?.(datePart && next ? `${datePart}T${next}` : '');
    }
  }

  return (
    <div className={`rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm ${className ?? ''}`}>
      {label ? <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p> : null}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <FancyDateInput
          {...dateProps}
          value={controlled ? datePart : undefined}
          defaultValue={!controlled ? datePart || undefined : undefined}
          onChange={handleDateChange}
          quickActions={dateQuickActions}
          disabled={disabled}
        />
        <FancyTimeInput
          {...timeProps}
          value={controlled ? timePart : undefined}
          defaultValue={!controlled ? timePart || undefined : undefined}
          onChange={handleTimeChange}
          quickActions={timeQuickActions}
          minuteStep={minuteStep}
          disabled={disabled}
        />
      </div>
      <div className="mt-3 text-xs text-slate-500">
        <span className="font-medium text-slate-700">Selected:</span> {combined || '—'}
        {helper ? <span className="ml-2 text-[11px] text-slate-400">{helper}</span> : null}
      </div>
      {name ? <input type="hidden" name={name} value={combined} required={required} /> : null}
    </div>
  );
}
