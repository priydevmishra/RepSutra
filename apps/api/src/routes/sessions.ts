import { Hono } from 'hono';
import { SessionCreate, SessionPatch, SetLogInput } from '@repsutra/shared/schemas';
import { findPRs, metAverage, sessionKcal, volumeKg } from '@repsutra/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../env.ts';
import { check, notFound } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { latestWeight } from '../services/calorie.ts';
import { toSession } from '../services/mappers.ts';

const DEFAULT_WEIGHT = 70;

async function sessionSummary(
  db: SupabaseClient,
  userId: string,
  sessionId: string,
  startedAt: string,
) {
  const sets = (
    check(
      await db.from('set_logs').select('exercise_id, reps, weight_kg').eq('session_id', sessionId),
    ) ?? []
  ).map((s) => ({
    exerciseId: s.exercise_id as string,
    reps: s.reps as number,
    weightKg: Number(s.weight_kg),
  }));
  const ids = [...new Set(sets.map((s) => s.exerciseId))];
  const previousBest: Record<string, number> = {};
  if (ids.length) {
    const prev =
      check(
        await db
          .from('set_logs')
          .select('exercise_id, weight_kg')
          .eq('user_id', userId)
          .in('exercise_id', ids)
          .neq('session_id', sessionId)
          .lt('logged_at', startedAt)
          .gt('reps', 0),
      ) ?? [];
    for (const p of prev)
      previousBest[p.exercise_id] = Math.max(previousBest[p.exercise_id] ?? 0, Number(p.weight_kg));
  }
  return { sets, prs: findPRs(sets, previousBest), volumeKg: volumeKg(sets) };
}

export const sessionRoutes = new Hono<AppEnv>()
  .post('/', valid('json', SessionCreate), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    const row = check(
      await db
        .from('workout_sessions')
        .upsert(
          {
            id: b.id,
            user_id: userId,
            template_id: b.templateId,
            gym_id: b.gymId,
            started_at: b.startedAt,
            status: 'active',
          },
          { onConflict: 'id', ignoreDuplicates: true },
        )
        .select('*')
        .maybeSingle(),
    );
    const session =
      row ?? check(await db.from('workout_sessions').select('*').eq('id', b.id).single());
    return c.json(toSession(session), 201);
  })
  .patch('/:id', valid('json', SessionPatch), async (c) => {
    const { db, userId } = c.var;
    const id = c.req.param('id');
    const b = c.req.valid('json');
    const existing = check(
      await db.from('workout_sessions').select('*').eq('id', id).maybeSingle(),
    );
    if (!existing) throw notFound('Session');
    const summary = await sessionSummary(db, userId, id, existing.started_at);

    const minutes =
      b.activeMinutes ??
      (b.endedAt ? (Date.parse(b.endedAt) - Date.parse(existing.started_at)) / 60_000 : 0);
    let metAvg = b.metAvg;
    if (metAvg === undefined && summary.sets.length) {
      const ids = [...new Set(summary.sets.map((s) => s.exerciseId))];
      const mets = check(await db.from('exercises').select('id, met').in('id', ids)) ?? [];
      const metById = new Map(mets.map((m) => [m.id as string, Number(m.met)]));
      metAvg = metAverage(
        summary.sets.map((s) => ({ met: metById.get(s.exerciseId) ?? 3.5, minutes: 1 })),
      );
    }
    const weightKg = (await latestWeight(db, userId)) ?? DEFAULT_WEIGHT;
    const kcal =
      b.status === 'done' ? sessionKcal({ metAvg: metAvg ?? 3.5, weightKg, minutes }) : null;

    const row = check(
      await db
        .from('workout_sessions')
        .update({
          ended_at: b.endedAt,
          status: b.status,
          active_minutes: Math.round(minutes * 10) / 10,
          kcal_burned: kcal === null ? null : Math.round(kcal * 10) / 10,
        })
        .eq('id', id)
        .select('*')
        .single(),
    );
    return c.json({
      ...toSession(row),
      prs: summary.prs,
      volumeKg: summary.volumeKg,
      sets: summary.sets.length,
    });
  })
  .post('/:id/sets', valid('json', SetLogInput), async (c) => {
    const { db, userId } = c.var;
    const sessionId = c.req.param('id');
    const s = c.req.valid('json');
    const row = check(
      await db
        .from('set_logs')
        .upsert({
          id: s.id,
          user_id: userId,
          session_id: sessionId,
          exercise_id: s.exerciseId,
          set_no: s.setNo,
          reps: s.reps,
          weight_kg: s.weightKg,
          logged_at: s.loggedAt,
        })
        .select('*')
        .single(),
    );
    return c.json(
      {
        id: row.id,
        sessionId,
        exerciseId: row.exercise_id,
        setNo: row.set_no,
        reps: row.reps,
        weightKg: Number(row.weight_kg),
        loggedAt: row.logged_at,
      },
      201,
    );
  });
