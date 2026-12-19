import { fromMinutes } from './time.ts';

export interface SleepMetrics {
  avgHours: number;
  avgBedtime: string | null;
  avgWake: string | null;
  wakeSdMinutes: number;
  nightsUnder7: number;
}

const DAY = 1440;

function clockMinutes(d: Date, tz?: string): number {
  if (!tz) return d.getHours() * 60 + d.getMinutes();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const h = Number(parts.find((x) => x.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((x) => x.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

/** Circular mean of clock times (minutes since midnight) → minutes in [0, 1440). */
export function circularMeanMinutes(values: number[]): number {
  let x = 0;
  let y = 0;
  for (const v of values) {
    const a = (v / DAY) * 2 * Math.PI;
    x += Math.cos(a);
    y += Math.sin(a);
  }
  let a = Math.atan2(y, x);
  if (a < 0) a += 2 * Math.PI;
  return Math.round((a / (2 * Math.PI)) * DAY) % DAY;
}

const circDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > DAY / 2) d -= DAY;
  while (d < -DAY / 2) d += DAY;
  return d;
};

export function sleepMetrics(logs: { start: Date; end: Date }[], tz?: string): SleepMetrics {
  if (!logs.length)
    return { avgHours: 0, avgBedtime: null, avgWake: null, wakeSdMinutes: 0, nightsUnder7: 0 };
  const hours = logs.map((l) => (l.end.getTime() - l.start.getTime()) / 3_600_000);
  const beds = logs.map((l) => clockMinutes(l.start, tz));
  const wakes = logs.map((l) => clockMinutes(l.end, tz));
  const meanWake = circularMeanMinutes(wakes);
  const variance = wakes.reduce((s, w) => s + circDiff(w, meanWake) ** 2, 0) / wakes.length;
  return {
    avgHours: Math.round((hours.reduce((s, h) => s + h, 0) / hours.length) * 10) / 10,
    avgBedtime: fromMinutes(circularMeanMinutes(beds)),
    avgWake: fromMinutes(meanWake),
    wakeSdMinutes: Math.round(Math.sqrt(variance)),
    nightsUnder7: hours.filter((h) => h < 7).length,
  };
}
