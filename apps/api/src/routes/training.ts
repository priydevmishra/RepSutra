import { Hono } from 'hono';
import { addDaysYmd, localDate, trainingSummary, weekStart, zonedTime } from '@repsutra/shared';
import type { AppEnv } from '../env.ts';
import { check } from '../lib/errors.ts';
import { loadProfile } from '../services/profile.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Progress › Training: weekly volume per muscle, workouts per week, recent PRs. */
export const trainingRoutes = new Hono<AppEnv>().get('/', async (c) => {
  const { db, userId } = c.var;
  const weeks = Math.min(26, Math.max(2, Number(c.req.query('weeks') ?? 8) || 8));
  const p = await loadProfile(db, userId);
  const thisWeek = weekStart(localDate(p.timezone));
  const from = zonedTime(p.timezone, addDaysYmd(thisWeek, -7 * (weeks - 1))).toISOString();
  const [sets, sessions] = await Promise.all([
    // All history for PR baselines; only the columns needed.
    db.from('set_logs').select('exercise_id, reps, weight_kg, logged_at').eq('user_id', userId),
    db
      .from('workout_sessions')
      .select('started_at, status')
      .eq('user_id', userId)
      .eq('status', 'done')
      .gte('started_at', from),
  ]);
  const setRows = (check(sets) ?? []) as any[];
  const ids = [...new Set(setRows.map((s) => s.exercise_id as string))];
  const ex = ids.length
    ? ((check(await db.from('exercises').select('id, name, primary_muscles').in('id', ids)) ??
        []) as any[])
    : [];
  const byId = new Map(ex.map((e) => [e.id as string, e]));
  const summary = trainingSummary({
    sets: setRows.map((s) => ({
      exerciseId: s.exercise_id,
      reps: s.reps,
      weightKg: Number(s.weight_kg),
      date: localDate(p.timezone, new Date(s.logged_at)),
      muscle: byId.get(s.exercise_id)?.primary_muscles?.[0] ?? 'other',
    })),
    sessionDates: ((check(sessions) ?? []) as any[]).map((s) =>
      localDate(p.timezone, new Date(s.started_at)),
    ),
    thisWeekStart: thisWeek,
    weeks,
  });
  return c.json({
    ...summary,
    prs: summary.prs.map((x) => ({ ...x, name: byId.get(x.exerciseId)?.name ?? x.exerciseId })),
  });
});
