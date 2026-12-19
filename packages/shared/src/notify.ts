import { dayTimeline } from './formulas/timeline.ts';
import { addDaysYmd, localDate, weekStart, zonedTime } from './formulas/zone.ts';

/** Deterministic positive 31-bit notification id from type + local date-time (FNV-1a). */
export function notificationId(type: string, localDateTime: string): number {
  const s = `${type}|${localDateTime}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) & 0x7fffffff || 1;
}

/** Random 6-char share code from A–Z and 2–9 (no 0/1/O/I confusion). */
export const SHARE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function shareCode(
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  return Array.from(random(6), (b) => SHARE_ALPHABET[b % SHARE_ALPHABET.length]).join('');
}

/** Reminder types stored in `reminders` for Telegram users (mirrors §12.2; DB check list). */
export type ServerReminderType =
  'morning_brief' | 'pre_meal' | 'workout' | 'post_meal' | 'water' | 'bedtime' | 'evening_summary';

/** Which settings toggle controls each type. */
export const REMINDER_PREF: Record<
  ServerReminderType,
  'morningBrief' | 'meals' | 'workout' | 'water' | 'bedtime' | 'eveningSummary'
> = {
  morning_brief: 'morningBrief',
  pre_meal: 'meals',
  workout: 'workout',
  post_meal: 'meals',
  water: 'water',
  bedtime: 'bedtime',
  evening_summary: 'eveningSummary',
};

/** Types that only make sense on a gym day; the cron skips them on rest days. */
export const GYM_DAY_TYPES: ReadonlySet<ServerReminderType> = new Set([
  'pre_meal',
  'workout',
  'post_meal',
]);

const clock = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};
const mins = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * Daily local times for the server reminders, from the same day timeline the app uses.
 * Gym reminders use the gym time; the cron checks whether the day is a gym day when firing.
 */
export function serverReminderTimes(p: {
  wakeTime: string;
  sleepTime: string;
  gymTime: string | null;
  gymDurationMin: number;
}): { type: ServerReminderType; localTime: string }[] {
  const out: { type: ServerReminderType; localTime: string }[] = [];
  const add = (type: ServerReminderType, t: string) => out.push({ type, localTime: t });
  add('morning_brief', clock(mins(p.wakeTime) + 15));
  const withGym = dayTimeline({
    wake: p.wakeTime,
    sleep: p.sleepTime,
    gymTime: p.gymTime,
    gymMinutes: p.gymDurationMin,
  });
  for (const s of withGym) {
    if (s.kind === 'meal' && s.isPreWorkout) add('pre_meal', s.time);
    if (s.kind === 'meal' && s.isPostWorkout) add('post_meal', s.time);
    if (s.kind === 'gym') add('workout', clock(mins(s.time) - 15));
  }
  const restDay = dayTimeline({
    wake: p.wakeTime,
    sleep: p.sleepTime,
    gymTime: null,
    gymMinutes: p.gymDurationMin,
  });
  for (const s of restDay) if (s.kind === 'water') add('water', s.time);
  add('bedtime', clock(mins(p.sleepTime) - 30));
  add('evening_summary', '21:00');
  return out;
}

/** Next instant strictly after `after` when the local clock in `tz` reads `hhmm`. */
export function nextLocalOccurrence(tz: string, hhmm: string, after: Date): Date {
  let day = localDate(tz, after);
  for (let i = 0; i < 3; i++) {
    const at = zonedTime(tz, day, hhmm);
    if (at.getTime() > after.getTime()) return at;
    day = addDaysYmd(day, 1);
  }
  return zonedTime(tz, day, hhmm);
}

/**
 * Week (Monday date) whose report is due at `now`, or null if this week's report time has not
 * passed yet. Report day/time are the user's local settings (default Sunday 21:00).
 */
export function dueReportWeek(
  tz: string,
  reportDay: number,
  reportTime: string,
  now: Date,
): string | null {
  const today = localDate(tz, now);
  const monday = weekStart(today);
  const due = zonedTime(tz, addDaysYmd(monday, reportDay - 1), reportTime);
  return now.getTime() >= due.getTime() ? monday : null;
}
