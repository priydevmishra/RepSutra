import { useEffect } from 'react';
import { activeGym, useGyms, useMe, usePlan } from '../../lib/queries.ts';

/** Reschedules the next 7 days of local notifications when the app opens or the plan / times change. */
export function NotificationSync() {
  const me = useMe();
  const gyms = useGyms();
  const plan = usePlan(activeGym(gyms.data)?.id);
  const profile = me.data?.profile;
  useEffect(() => {
    if (!profile || !plan.data) return;
    void import('../../lib/notifications.ts')
      .then((n) =>
        n.rescheduleAll({ plan: plan.data!, gymTime: profile.gymTime, timezone: profile.timezone }),
      )
      .catch(() => {});
  }, [plan.data, profile?.gymTime, profile?.timezone]);
  return null;
}
