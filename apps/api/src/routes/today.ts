import { Hono } from 'hono';
import { dayTimeline } from '@repsutra/shared';
import type { AppEnv } from '../env.ts';
import { check, notFound } from '../lib/errors.ts';
import { activeGymId, loadExercises } from '../services/catalog.ts';
import { computeTargets, latestWeight } from '../services/calorie.ts';
import { toProfile, toSession } from '../services/mappers.ts';
import { loadPlan } from '../services/plan.ts';
import { localDay } from '../services/time.ts';

/** Everything the home screen needs in one call. */
export const todayRoutes = new Hono<AppEnv>().get('/', async (c) => {
  const { db, userId } = c.var;
  const [profileRes, weightKg, gymId] = await Promise.all([
    db.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    latestWeight(db, userId),
    activeGymId(db, userId),
  ]);
  const pr = check(profileRes);
  if (!pr) throw notFound('Profile');
  const profile = toProfile(pr);
  const { date, isoWeekday } = localDay(profile.timezone);

  const plan = gymId ? await loadPlan(db, userId, gymId) : [];
  const template = plan.find((t) => t.isoWeekday === isoWeekday) ?? null;
  const ids = new Set(template?.exercises.map((e) => e.exerciseId));
  const exercises = ids.size ? (await loadExercises(db)).filter((e) => ids.has(e.id)) : [];

  // Sessions started in the last 36 h; the client picks the ones on its local date.
  const since = new Date(Date.now() - 36 * 3_600_000).toISOString();
  const sessions = (
    check(
      await db
        .from('workout_sessions')
        .select('*')
        .eq('user_id', userId)
        .gte('started_at', since)
        .order('started_at', { ascending: false }),
    ) ?? []
  ).map(toSession);

  const gymDay = !!template && !template.isRestDay;
  return c.json({
    date,
    isoWeekday,
    gymId,
    template,
    exercises,
    sessions,
    timeline: dayTimeline({
      wake: profile.wakeTime,
      sleep: profile.sleepTime,
      gymTime: gymDay ? profile.gymTime : null,
      gymMinutes: profile.gymDurationMin,
    }),
    targets: computeTargets(profile, weightKg, gymDay),
    totals: null, // phase 2
    sleep: null, // phase 2
  });
});
