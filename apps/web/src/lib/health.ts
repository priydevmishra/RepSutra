import { addDaysYmd, localDate, mergeSleepSamples, zonedTime } from '@repsutra/shared';
import { api } from './api.ts';
import { isNative } from './native.ts';

/** Health Connect (Android) via @capgo/capacitor-health, loaded only when used. */
const KEY = 'repsutra-health';
const plugin = async () => (await import('@capgo/capacitor-health')).Health;

export const healthEnabled = () => localStorage.getItem(KEY) === '1';

export async function healthAvailable(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    return (await (await plugin()).isAvailable()).available;
  } catch {
    return false;
  }
}

/** Ask for read access to sleep and steps only. */
export async function connectHealth(): Promise<boolean> {
  const h = await plugin();
  const s = await h.requestAuthorization({ read: ['sleep', 'steps'], write: [] });
  const ok = s.readAuthorized.includes('sleep') || s.readAuthorized.includes('steps');
  if (ok) localStorage.setItem(KEY, '1');
  return ok;
}

export const disconnectHealth = async () => {
  localStorage.removeItem(KEY);
  await (await plugin()).openHealthConnectSettings().catch(() => {});
};

/** Read the last 7 days and send merged nights + daily step totals to the API. */
export async function syncHealth(tz: string): Promise<{ sleep: number; steps: number }> {
  const h = await plugin();
  const today = localDate(tz);
  const start = zonedTime(tz, addDaysYmd(today, -7)).toISOString();
  const end = new Date().toISOString();
  const [sleep, steps] = await Promise.all([
    h
      .readSamples({
        dataType: 'sleep',
        startDate: start,
        endDate: end,
        limit: 500,
        ascending: true,
      })
      .catch(() => ({ samples: [] })),
    h
      .queryAggregated({
        dataType: 'steps',
        startDate: start,
        endDate: end,
        bucket: 'day',
        aggregation: 'sum',
      })
      .catch(() => ({ samples: [] })),
  ]);
  const nights = mergeSleepSamples(
    sleep.samples.map((s) => ({ start: s.startDate, end: s.endDate, state: s.sleepState })),
  );
  // Buckets are device-local days; label each by its local date in the profile zone.
  const byDay = new Map<string, number>();
  for (const b of steps.samples) {
    const d = localDate(tz, new Date(Date.parse(b.startDate) + 12 * 3_600_000));
    byDay.set(d, (byDay.get(d) ?? 0) + Math.round(b.value));
  }
  return api('/health/import', {
    method: 'POST',
    body: {
      sleep: nights.slice(-30),
      steps: [...byDay].map(([date, n]) => ({ date, steps: Math.min(200000, n) })),
    },
  });
}
