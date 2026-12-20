import {
  addDaysYmd,
  dayTimeline,
  isoWeekday,
  localDate,
  notificationId,
  toMinutes,
  waterPerSlotMl,
  zonedTime,
  type WorkoutTemplate,
} from '@repsutra/shared';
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

async function askPermission(): Promise<boolean> {
  if (!isNative()) {
    if (!('Notification' in window)) return false;
    return (await Notification.requestPermission()) === 'granted';
  }
  const ln = await plugin();
  const s = await ln.requestPermissions();
  return s.display === 'granted';
}

/**
 * Asks for notification permission. On some Android skins the plugin's promise never settles
 * (no dialog shown, no answer), so give up after `timeoutMs` and treat it as not granted.
 */
export function requestPermission(timeoutMs = 15_000): Promise<boolean> {
  return Promise.race([
    askPermission().catch(() => false),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs)),
  ]);
}

export interface PlannedNotification {
  id: number;
  title: string;
  body: string;
  at: Date;
  type: string;
  actionTypeId?: string;
}

export interface ReminderInput {
  plan: WorkoutTemplate[];
  timezone: string;
  wakeTime: string;
  sleepTime: string;
  gymTime: string | null;
  gymDurationMin: number;
  prefs?: ReminderPrefs;
  /** Today's numbers, for the texts of today's notifications. */
  today?: {
    date: string;
    wake: string;
    waterMl: number;
    waterTargetMl: number;
    kcalIn: number;
    kcalTarget: number | null;
    kcalBurned: number;
  };
  now?: Date;
}

const hhmm = (m: number) =>
  `${String(Math.floor((((m % 1440) + 1440) % 1440) / 60)).padStart(2, '0')}:${String((((m % 1440) + 1440) % 1440) % 60).padStart(2, '0')}`;
const L = (ml: number) => (Math.floor(ml / 100) / 10).toFixed(1);
const MEAL_NAME: Record<string, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

/**
 * All local reminders for the next 7 days (§12.2), in the user's timezone. Pure, so it is tested.
 * Ids come from type + local date-time, so rescheduling replaces instead of duplicating.
 */
export function planReminders(p: ReminderInput): PlannedNotification[] {
  const now = p.now ?? new Date();
  const prefs = p.prefs ?? DEFAULT_PREFS;
  const out: PlannedNotification[] = [];
  const startDate = localDate(p.timezone, now);
  for (let i = 0; i < 7; i++) {
    const date = addDaysYmd(startDate, i);
    const t = p.plan.find((x) => x.isoWeekday === isoWeekday(date));
    const gymDay = !!t && !t.isRestDay && t.exercises.length > 0 && !!p.gymTime;
    const isToday = i === 0 && p.today?.date === date;
    const wake = isToday ? p.today!.wake : p.wakeTime;
    const slots = dayTimeline({
      wake,
      sleep: p.sleepTime,
      gymTime: gymDay ? p.gymTime : null,
      gymMinutes: p.gymDurationMin,
    });
    const add = (
      type: string,
      time: string,
      title: string,
      body: string,
      actionTypeId?: string,
    ) => {
      let day = date;
      // Times after midnight (late sleepers) belong to the next calendar day.
      if (toMinutes(time) < toMinutes(wake) && type !== 'morning_brief') day = addDaysYmd(date, 1);
      const at = zonedTime(p.timezone, day, time);
      if (at.getTime() <= now.getTime()) return;
      out.push({
        id: notificationId(type, `${day}T${time}`),
        type,
        title,
        body,
        at,
        ...(actionTypeId ? { actionTypeId } : {}),
      });
    };

    const breakfast = slots.find((s) => s.slot === 'breakfast');
    if (prefs.morningBrief) {
      const body = isToday
        ? [
            gymDay ? `${t!.name} today` : 'Rest day',
            breakfast && `Breakfast ${breakfast.time}`,
            `Water ${L(p.today!.waterTargetMl)} L`,
          ]
            .filter(Boolean)
            .join(' · ')
        : "Check today's plan";
      add('morning_brief', hhmm(toMinutes(wake) + 15), 'Good morning', body);
    }
    for (const s of slots) {
      const kcal =
        isToday && p.today!.kcalTarget && s.kcalShare
          ? Math.round((p.today!.kcalTarget * s.kcalShare) / 10) * 10
          : null;
      if (s.kind === 'meal' && prefs.meals) {
        if (s.isPreWorkout)
          add(
            'pre_meal',
            s.time,
            'Pre-workout meal now',
            kcal ? `Something light with carbs (≈${kcal} kcal)` : 'Something light with carbs',
          );
        else if (s.isPostWorkout) add('post_meal', s.time, 'Post-workout meal', '30 g+ protein');
        else
          add(
            'meal',
            s.time,
            `${MEAL_NAME[s.slot] ?? 'Snack'} time`,
            kcal ? `About ${kcal} kcal` : "Check today's plan",
          );
      }
      if (s.kind === 'water' && prefs.water) {
        if (isToday) {
          const all = slots.filter((x) => x.kind === 'water');
          const idx = all.indexOf(s);
          const expectedBefore = (p.today!.waterTargetMl * idx) / all.length;
          if (p.today!.waterMl >= expectedBefore + p.today!.waterTargetMl / all.length) continue; // on pace
          const per = waterPerSlotMl(p.today!.waterTargetMl - p.today!.waterMl, all.length - idx);
          add(
            'water',
            s.time,
            `Drink ${per} ml`,
            `${L(p.today!.waterMl)} / ${L(p.today!.waterTargetMl)} L`,
          );
        } else add('water', s.time, 'Time for water', 'A glass now keeps you on pace');
      }
      if (s.kind === 'gym' && prefs.workout) {
        add(
          'workout',
          hhmm(toMinutes(s.time) - 15),
          isToday ? `${t!.name} in 15 min` : 'Workout in 15 min',
          isToday ? `${t!.exercises.length} exercises` : "Check today's plan",
        );
      }
    }
    if (prefs.bedtime)
      add(
        'bedtime',
        hhmm(toMinutes(p.sleepTime) - 30),
        'Wind down',
        'Tap when going to sleep',
        'BEDTIME',
      );
    if (prefs.eveningSummary) {
      const body =
        isToday && p.today!.kcalTarget
          ? `Today: ${p.today!.kcalIn.toLocaleString('en-IN')} / ${p.today!.kcalTarget.toLocaleString('en-IN')} kcal · ${L(p.today!.waterMl)} L water · ${Math.round(p.today!.kcalBurned)} kcal burned`
          : 'See how today went';
      add('evening_summary', '21:00', 'Evening summary', body);
    }
  }
  return out;
}

/** Back-compat helper: just the workout reminders. */
export function planWorkoutReminders(p: {
  plan: WorkoutTemplate[];
  gymTime: string | null;
  timezone: string;
  now?: Date;
}): PlannedNotification[] {
  if (!p.gymTime) return [];
  return planReminders({
    ...p,
    wakeTime: '06:00',
    sleepTime: '23:00',
    gymDurationMin: 60,
    prefs: {
      workout: true,
      meals: false,
      water: false,
      bedtime: false,
      morningBrief: false,
      eveningSummary: false,
    },
  });
}

let actionsReady = false;
/** Register the bedtime "Sleeping now" action and its handler once. */
async function ensureActions(onSleepNow: () => void) {
  if (actionsReady) return;
  actionsReady = true;
  const ln = await plugin();
  await ln.registerActionTypes({
    types: [{ id: 'BEDTIME', actions: [{ id: 'sleep_now', title: 'Sleeping now' }] }],
  });
  await ln.addListener('localNotificationActionPerformed', (e) => {
    if (e.actionId === 'sleep_now') onSleepNow();
  });
}

/** Cancel pending app notifications (except a running rest timer) and schedule the next 7 days. */
export async function rescheduleAll(
  input: ReminderInput & { onSleepNow?: () => void; channel?: 'local' | 'telegram' | 'both' },
): Promise<number> {
  if (!isNative()) return 0;
  const ln = await plugin();
  const perm = await ln.checkPermissions();
  if (perm.display !== 'granted') return 0;
  if (input.onSleepNow) await ensureActions(input.onSleepNow);
  const pending = await ln.getPending();
  const rest = localStorage.getItem('repsutra-rest-id');
  const cancel = pending.notifications
    .filter((n) => String(n.id) !== rest)
    .map((n) => ({ id: n.id }));
  if (cancel.length) await ln.cancel({ notifications: cancel });
  // Telegram-only users get their reminders from the server instead (§14).
  const list = input.channel === 'telegram' ? [] : planReminders({ ...input, prefs: loadPrefs() });
  if (list.length) {
    await ln.schedule({
      notifications: list.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        schedule: { at: n.at, allowWhileIdle: true },
        ...(n.actionTypeId ? { actionTypeId: n.actionTypeId } : {}),
      })),
    });
  }
  return list.length;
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

/** One immediate local notification (e.g. "weekly report ready" on app open). */
export async function notifyOnce(type: string, key: string, title: string, body: string) {
  if (!isNative()) return;
  const ln = await plugin();
  if ((await ln.checkPermissions()).display !== 'granted') return;
  await ln
    .schedule({
      notifications: [
        {
          id: notificationId(type, key),
          title,
          body,
          schedule: { at: new Date(Date.now() + 1000) },
        },
      ],
    })
    .catch(() => {});
}
