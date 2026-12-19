import { Hono } from 'hono';
import { dayTimeline, localDate, isoWeekday as weekdayOf } from '@repsutra/shared';
import type { AppEnv } from '../env.ts';
import { check } from '../lib/errors.ts';
import { activeGymId, loadExercises } from '../services/catalog.ts';
import { computeTargets, latestWeight } from '../services/calorie.ts';
import { dayTotals, sleepState } from '../services/day.ts';
import { toSession } from '../services/mappers.ts';
import { loadPlan } from '../services/plan.ts';
import { loadProfile } from '../services/profile.ts';

/** Everything the home screen needs in one call. */
export const todayRoutes = new Hono<AppEnv>().get('/', async (c) => {
  const { db, userId } = c.var;
  const [profile, weightKg, gymId] = await Promise.all([
    loadProfile(db, userId),
    latestWeight(db, userId),
    activeGymId(db, userId),
  ]);
  const date = localDate(profile.timezone);
  const isoWeekday = weekdayOf(date);

  const plan = gymId ? await loadPlan(db, userId, gymId) : [];
  const template = plan.find((t) => t.isoWeekday === isoWeekday) ?? null;
  const ids = new Set(template?.exercises.map((e) => e.exerciseId));
  const exercises = ids.size ? (await loadExercises(db)).filter((e) => ids.has(e.id)) : [];

  const since = new Date(Date.now() - 36 * 3_600_000).toISOString();
  const [sessionRows, totals, sleep, stepsRow] = await Promise.all([
    db
      .from('workout_sessions')
      .select('*')
      .eq('user_id', userId)
      .gte('started_at', since)
      .order('started_at', { ascending: false }),
    dayTotals(db, userId, profile.timezone, date),
    sleepState(db, userId, profile.timezone, date),
    db
      .from('daily_steps')
      .select('steps')
      .eq('user_id', userId)
      .eq('local_date', date)
      .maybeSingle(),
  ]);
  const sessions = (check(sessionRows) ?? []).map(toSession);

  const gymDay = !!template && !template.isRestDay && template.exercises.length > 0;
  // A logged wake time anchors today's timeline.
  const wake = sleep.lastNight?.wake ?? profile.wakeTime;
  return c.json({
    date,
    isoWeekday,
    gymId,
    template,
    exercises,
    sessions,
    wake,
    timeline: dayTimeline({
      wake,
      sleep: profile.sleepTime,
      gymTime: gymDay ? profile.gymTime : null,
      gymMinutes: profile.gymDurationMin,
    }),
    targets: computeTargets(profile, weightKg, gymDay),
    totals,
    sleep,
    /** From Health Connect when connected; null otherwise. */
    steps: (check(stepsRow) as { steps: number } | null)?.steps ?? null,
  });
});
