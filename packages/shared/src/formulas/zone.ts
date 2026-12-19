/** Timezone helpers built on Intl (no dependency). */

function parts(tz: string, at: Date) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return {
    y: g('year'),
    m: g('month'),
    d: g('day'),
    h: g('hour'),
    mi: g('minute'),
    s: g('second'),
  };
}

/** Offset of `tz` from UTC at instant `at`, in minutes (IST = +330). */
export function tzOffsetMinutes(tz: string, at: Date): number {
  const x = parts(tz, at);
  return Math.round(
    (Date.UTC(x.y, x.m - 1, x.d, x.h, x.mi, x.s) - Math.floor(at.getTime() / 1000) * 1000) / 60_000,
  );
}

/** Local calendar date "YYYY-MM-DD" of an instant in `tz`. */
export function localDate(tz: string, at: Date = new Date()): string {
  const x = parts(tz, at);
  return `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`;
}

/** Local clock "HH:mm" of an instant in `tz`. */
export function localClock(tz: string, at: Date): string {
  const x = parts(tz, at);
  return `${String(x.h).padStart(2, '0')}:${String(x.mi).padStart(2, '0')}`;
}

/** ISO weekday (1 = Mon … 7 = Sun) of a "YYYY-MM-DD" date. */
export function isoWeekday(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  const wd = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** The UTC instant of a local date + "HH:mm" in `tz` (handles DST by re-checking the offset). */
export function zonedTime(tz: string, ymd: string, hhmm = '00:00'): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const naive = Date.UTC(y!, m! - 1, d!, h ?? 0, mi ?? 0);
  let t = naive - tzOffsetMinutes(tz, new Date(naive)) * 60_000;
  t = naive - tzOffsetMinutes(tz, new Date(t)) * 60_000;
  return new Date(t);
}

/** [start, end) of a local day as UTC instants. */
export function dayBounds(tz: string, ymd: string): { start: Date; end: Date } {
  return { start: zonedTime(tz, ymd), end: zonedTime(tz, addDaysYmd(ymd, 1)) };
}

/** Monday of the week containing `ymd`. */
export function weekStart(ymd: string): string {
  return addDaysYmd(ymd, 1 - isoWeekday(ymd));
}
