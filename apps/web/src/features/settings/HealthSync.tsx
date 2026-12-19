import { useEffect } from 'react';
import { isNative, onResume } from '../../lib/native.ts';
import { keys, queryClient, useMe } from '../../lib/queries.ts';

const LAST = 'repsutra-health-last';
const EVERY_MS = 30 * 60_000;

/** When Health Connect is connected, pull sleep + steps on app open/resume (at most every 30 min). */
export function HealthSync() {
  const tz = useMe().data?.profile.timezone;
  useEffect(() => {
    if (!tz || !isNative()) return;
    const run = async () => {
      if (Date.now() - Number(localStorage.getItem(LAST) ?? 0) < EVERY_MS) return;
      const h = await import('../../lib/health.ts');
      if (!h.healthEnabled()) return;
      localStorage.setItem(LAST, String(Date.now()));
      await h.syncHealth(tz);
      void queryClient.invalidateQueries({ queryKey: keys.today });
      void queryClient.invalidateQueries({ queryKey: ['sleep'] });
    };
    void run().catch(() => {});
    onResume(() => void run().catch(() => {}));
  }, [tz]);
  return null;
}
