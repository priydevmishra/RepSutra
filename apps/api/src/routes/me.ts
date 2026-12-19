import { Hono } from 'hono';
import { ProfileUpdate } from '@repsutra/shared/schemas';
import type { AppEnv } from '../env.ts';
import { check, notFound } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { computeTargets, latestWeight } from '../services/calorie.ts';
import { fromProfileUpdate, toProfile } from '../services/mappers.ts';

async function loadMe(c: { var: AppEnv['Variables'] }) {
  const { db, userId } = c.var;
  const [row, weightKg] = await Promise.all([
    db.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    latestWeight(db, userId),
  ]);
  const r = check(row);
  if (!r) throw notFound('Profile');
  const profile = toProfile(r);
  return { profile, weightKg, targets: computeTargets(profile, weightKg, !!profile.gymTime) };
}

export const meRoutes = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await loadMe(c)))
  .put('/', valid('json', ProfileUpdate), async (c) => {
    const { db, userId } = c.var;
    const body = c.req.valid('json');
    const patch = fromProfileUpdate(body);
    if (Object.keys(patch).length)
      check(await db.from('profiles').update(patch).eq('user_id', userId));
    if (body.weightKg !== undefined) {
      check(await db.from('body_metrics').insert({ user_id: userId, weight_kg: body.weightKg }));
    }
    return c.json(await loadMe(c));
  })
  .get('/targets', async (c) => {
    const me = await loadMe(c);
    return c.json(me.targets);
  });
