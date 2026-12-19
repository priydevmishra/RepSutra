import { toMinutes } from '@repsutra/shared';

/** "18:30" → "6:30 pm" (en-IN style). */
export function fmtClock(hhmm: string | null | undefined): string {
  if (!hhmm) return '';
  const m = toMinutes(hhmm);
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const suffix = h < 12 ? 'am' : 'pm';
  return `${h % 12 || 12}:${mm} ${suffix}`;
}

/** seconds → "m:ss" or "h:mm:ss". */
export function fmtDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export const fmtKg = (kg: number) => `${Number.isInteger(kg) ? kg : kg.toFixed(1)} kg`;
export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-IN');

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAYS_LONG = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

export function fmtTarget(
  sets: number,
  repsMin: number,
  repsMax: number,
  restSec: number,
  unit = '',
) {
  const reps = repsMin === repsMax ? `${repsMin}` : `${repsMin}–${repsMax}`;
  return `${sets} × ${reps}${unit} · rest ${restSec} s`;
}
