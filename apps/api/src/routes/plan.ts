import { Hono } from 'hono';
import { ApplyStarterInput, SuggestInput, TemplateInput } from '@repsutra/shared/schemas';
import { applyStarter, suggestExercises, type Split } from '@repsutra/shared';
import splits from '@repsutra/seed/splits.json';
import type { AppEnv } from '../env.ts';
import { badRequest, check, notFound } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { activeGymId, loadAvailable } from '../services/catalog.ts';
import { loadPlan, saveTemplate } from '../services/plan.ts';

const SPLITS = splits as Split[];

export const planRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const { db, userId } = c.var;
    const gymId = c.req.query('gymId') || (await activeGymId(db, userId));
    if (!gymId) throw badRequest('No active gym');
    return c.json(await loadPlan(db, userId, gymId));
  })
  .get('/splits', (c) => c.json(SPLITS))
  .put('/:templateId', valid('json', TemplateInput), async (c) => {
    const { db, userId } = c.var;
    const id = c.req.param('templateId');
    const existing = check(
      await db.from('workout_templates').select('id, gym_id').eq('id', id).maybeSingle(),
    ) as { gym_id: string } | null;
    if (!existing) throw notFound('Template');
    await saveTemplate(db, userId, id, c.req.valid('json'));
    const plan = await loadPlan(db, userId, existing.gym_id);
    return c.json(plan.find((t) => t.id === id));
  })
  .post('/apply-starter', valid('json', ApplyStarterInput), async (c) => {
    const { db, userId } = c.var;
    const { gymId, splitId } = c.req.valid('json');
    const split = SPLITS.find((s) => s.id === splitId);
    if (!split) throw badRequest('Unknown split');
    const current = await loadPlan(db, userId, gymId);
    const { available } = await loadAvailable(db, gymId);
    const generated = applyStarter(split, gymId, available, () => crypto.randomUUID());
    for (const t of generated) {
      const target = current.find((x) => x.isoWeekday === t.isoWeekday);
      if (target) await saveTemplate(db, userId, target.id, t);
    }
    return c.json(await loadPlan(db, userId, gymId));
  })
  .post('/suggest', valid('json', SuggestInput), async (c) => {
    const { gymId, muscleGroups } = c.req.valid('json');
    const { available } = await loadAvailable(c.var.db, gymId);
    return c.json(
      suggestExercises(muscleGroups, available).map((s) => ({ ...s, id: crypto.randomUUID() })),
    );
  });
