import { useEffect } from 'react';
import { activeGym, useGyms, useMe, usePlan, useToday } from '../../lib/queries.ts';
import { useSync } from '../../lib/sync.ts';
import { withPending } from '../today/dayView.ts';

/** Reschedules the next 7 days of local notifications when the app opens or plan / times / today's logs change. */
export function NotificationSync() {
  const me = useMe();
  const gyms = useGyms();
  const plan = usePlan(activeGym(gyms.data)?.id);
  const today = useToday();
  const ops = useSync((s) => s.pendingOps);
  const profile = me.data?.profile;
  const t = today.data;
  const totals = t && profile ? withPending(t.totals, ops, profile.timezone, t.date) : null;
  const key = JSON.stringify([
    plan.dataUpdatedAt,
    profile?.wakeTime,
    profile?.sleepTime,
    profile?.gymTime,
    profile?.timezone,
    profile?.notifyChannel,
    t?.wake,
    totals?.waterMl,
    totals?.kcalIn,
  ]);

  useEffect(() => {
    if (!profile || !plan.data) return;
    const timer = setTimeout(() => {
      void import('../../lib/notifications.ts')
        .then((n) =>
          n.rescheduleAll({
            plan: plan.data!,
            timezone: profile.timezone,
            wakeTime: profile.wakeTime,
            sleepTime: profile.sleepTime,
            gymTime: profile.gymTime,
            gymDurationMin: profile.gymDurationMin,
            channel: profile.notifyChannel,
            today:
              t && totals
                ? {
                    date: t.date,
                    wake: t.wake,
                    waterMl: totals.waterMl,
                    waterTargetMl: t.targets?.waterMl ?? 2500,
                    kcalIn: totals.kcalIn,
                    kcalTarget: t.targets?.kcal ?? null,
                    kcalBurned: totals.kcalBurned,
                  }
                : undefined,
            onSleepNow: () =>
              void import('../../lib/logs.ts').then((l) => l.sleepStart('notification')),
          }),
        )
        .catch(() => {});
    }, 1500); // debounce bursts of changes
    return () => clearTimeout(timer);
  }, [key]);
  return null;
}
