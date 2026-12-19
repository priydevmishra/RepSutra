import { notificationId, toMinutes, type WorkoutTemplate } from '@repsutra/shared';
import { TZDate } from '@date-fns/tz';
import { addDays } from 'date-fns/addDays';
import { isNative } from './native.ts';

export const REST_TYPE = 'rest_timer';

export interface ReminderPrefs {
  workout: boolean;
  meals: boolean;
  water: boolean;
  bedtime: boolean;
  morningBrief: boolean;
  eveningSummary: boolean;
}
export const DEFAULT_PREFS: ReminderPrefs = {
  workout: true,
  meals: true,
  water: true,
  bedtime: true,
  morningBrief: true,
  eveningSummary: true,
};

const PREFS_KEY = 'repsutra-reminders';
export const loadPrefs = (): ReminderPrefs => ({
  ...DEFAULT_PREFS,
  ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<ReminderPrefs>),
});
export const savePrefs = (p: ReminderPrefs) => localStorage.setItem(PREFS_KEY, JSON.stringify(p));

async function plugin() {
  return (await import('@capacitor/local-notifications')).LocalNotifications;
}

export async function requestPermission(): Promise<boolean> {
  if (!isNative()) {
    if (!('Notification' in window)) return false;
    return (await Notification.requestPermission()) === 'granted';
  }
  const ln = await plugin();
  const s = await ln.requestPermissions();
  return s.display === 'granted';
}

export interface PlannedNotification {
  id: number;
  title: string;
  body: string;
  at: Date;
  type: string;
}

/**
 * Workout reminders for the next 7 days (gym time − 15 min on training days), in the user's timezone.
 * Pure so it can be tested; ids are deterministic so rescheduling replaces instead of duplicating.
 */
export function planWorkoutReminders(p: {
  plan: WorkoutTemplate[];
  gymTime: string | null;
  timezone: string;
  now?: Date;
}): PlannedNotification[] {
  if (!p.gymTime) return [];
  const now = p.now ?? new Date();
  const out: PlannedNotification[] = [];
  const startMin = toMinutes(p.gymTime) - 15;
  for (let i = 0; i < 7; i++) {
    const day = addDays(new TZDate(now, p.timezone), i);
    const isoWeekday = ((day.getDay() + 6) % 7) + 1;
    const t = p.plan.find((x) => x.isoWeekday === isoWeekday);
    if (!t || t.isRestDay || !t.exercises.length) continue;
    const at = new TZDate(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      Math.floor(startMin / 60),
      startMin % 60,
      0,
      p.timezone,
    );
    if (at.getTime() <= now.getTime()) continue;
    const local = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}T${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
    out.push({
      id: notificationId('workout', local),
      type: 'workout',
      title: i === 0 ? `${t.name} in 15 min` : 'Workout in 15 min',
      body: i === 0 ? `${t.exercises.length} exercises` : "Check today's plan",
      at: new Date(at.getTime()),
    });
  }
  return out;
}

/** Cancel pending app notifications (except a running rest timer) and schedule the next 7 days. */
export async function rescheduleAll(p: {
  plan: WorkoutTemplate[];
  gymTime: string | null;
  timezone: string;
}): Promise<void> {
  if (!isNative()) return;
  const ln = await plugin();
  const perm = await ln.checkPermissions();
  if (perm.display !== 'granted') return;
  const pending = await ln.getPending();
  const keep = new Set<number>();
  const rest = localStorage.getItem('repsutra-rest-id');
  if (rest) keep.add(Number(rest));
  const cancel = pending.notifications.filter((n) => !keep.has(n.id)).map((n) => ({ id: n.id }));
  if (cancel.length) await ln.cancel({ notifications: cancel });
  const prefs = loadPrefs();
  const list = prefs.workout ? planWorkoutReminders(p) : [];
  if (list.length) {
    await ln.schedule({
      notifications: list.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        schedule: { at: n.at, allowWhileIdle: true },
      })),
    });
  }
}

/** Rest timer end: fires only matters when the app is in the background. */
export async function scheduleRestEnd(sessionId: string, at: Date, body: string): Promise<void> {
  if (!isNative()) return;
  const ln = await plugin();
  const id = notificationId(REST_TYPE, sessionId);
  localStorage.setItem('repsutra-rest-id', String(id));
  await ln.cancel({ notifications: [{ id }] }).catch(() => {});
  await ln
    .schedule({
      notifications: [{ id, title: 'Rest over', body, schedule: { at, allowWhileIdle: true } }],
    })
    .catch(() => {});
}

export async function cancelRestEnd(sessionId: string): Promise<void> {
  localStorage.removeItem('repsutra-rest-id');
  if (!isNative()) return;
  const ln = await plugin();
  await ln
    .cancel({ notifications: [{ id: notificationId(REST_TYPE, sessionId) }] })
    .catch(() => {});
}
