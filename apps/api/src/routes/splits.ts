import { Hono } from 'hono';
import { ImportSplitInput, SharedSplitPayload, ShareSplitInput } from '@repsutra/shared/schemas';
import { remapToGym, shareCode } from '@repsutra/shared';
import * as v from 'valibot';
import type { AppEnv, Deps } from '../env.ts';
import { AppError, check, notFound } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { loadAvailable } from '../services/catalog.ts';
import { loadPlan, saveTemplate } from '../services/plan.ts';

/**
 * Split sharing by 6-character code (§16.6). Codes are read with the service role because
 * shared_splits has no select policy (nobody can list other people's codes).
 */
export const splitRoutes = (deps: Deps) =>
  new Hono<AppEnv>()
    .post('/share', valid('json', ShareSplitInput), async (c) => {
      const { db, userId } = c.var;
      const { gymId } = c.req.valid('json');
      const gym = check(await db.from('gyms').select('id').eq('id', gymId).maybeSingle());
      if (!gym) throw notFound('Gym');
      const plan = await loadPlan(db, userId, gymId);
      const payload: SharedSplitPayload = {
        templates: plan.map((t) => ({
          isoWeekday: t.isoWeekday,
          name: t.name,
          isRestDay: t.isRestDay,
          muscleGroups: t.muscleGroups,
          exercises: t.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            sets: e.sets,
            repsMin: e.repsMin,
            repsMax: e.repsMax,
            restSec: e.restSec,
            ...(e.isTimed ? { isTimed: true } : {}),
          })),
        })),
      };
      // Insert as the user (RLS: owner_id = caller); retry on the rare code collision.
      for (let i = 0; i < 5; i++) {
        const code = shareCode();
        const r = await db.from('shared_splits').insert({ code, owner_id: userId, payload });
        if (!r.error) return c.json({ code }, 201);
        if (r.error.code !== '23505' && !/duplicate/i.test(r.error.message)) check(r);
      }
      throw new AppError(500, 'share_failed', 'Could not create a code. Try again.');
    })
    .post('/import', valid('json', ImportSplitInput), async (c) => {
      const { db, userId } = c.var;
      const { code, gymId } = c.req.valid('json');
      const row = check(
        await deps
          .serviceDb(c.env)
          .from('shared_splits')
          .select('payload')
          .eq('code', code)
          .maybeSingle(),
      ) as { payload: unknown } | null;
      if (!row) throw notFound('Code');
      const parsed = v.safeParse(SharedSplitPayload, row.payload);
      if (!parsed.success) throw new AppError(422, 'bad_split', 'That code holds an old format');
      const [current, { all, available }] = await Promise.all([
        loadPlan(db, userId, gymId),
        loadAvailable(db, gymId),
      ]);
      const catalog = new Map(all.map((e) => [e.id, e]));
      let swapped = 0;
      let dropped = 0;
      for (const t of parsed.output.templates) {
        const target = current.find((x) => x.isoWeekday === t.isoWeekday);
        if (!target) continue;
        const { items, unresolved } = remapToGym(
          t.exercises.map((e, i) => ({
            ...e,
            id: crypto.randomUUID(),
            position: i,
            targetWeightKg: null,
          })),
          catalog,
          available,
        );
        swapped += items.filter((x) => x.swappedFrom).length;
        dropped += unresolved.length;
        await saveTemplate(db, userId, target.id, {
          name: t.name,
          muscleGroups: t.muscleGroups,
          isRestDay: t.isRestDay,
          exercises: items,
        });
      }
      return c.json({ plan: await loadPlan(db, userId, gymId), swapped, dropped });
    });
