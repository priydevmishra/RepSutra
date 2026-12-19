import { Hono } from 'hono';
import { GymInput } from '@repsutra/shared/schemas';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../env.ts';
import { check, notFound } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { toGym } from '../services/mappers.ts';

async function listGyms(db: SupabaseClient) {
  const [gyms, eq] = await Promise.all([
    db.from('gyms').select('*').order('created_at'),
    db.from('gym_equipment').select('gym_id, equipment_id'),
  ]);
  const links = check(eq) ?? [];
  return (check(gyms) ?? []).map((g) =>
    toGym(
      g,
      links.filter((l) => l.gym_id === g.id).map((l) => l.equipment_id as string),
    ),
  );
}

async function setEquipment(db: SupabaseClient, userId: string, gymId: string, ids: string[]) {
  check(await db.from('gym_equipment').delete().eq('gym_id', gymId));
  const unique = [...new Set(ids)];
  if (unique.length) {
    check(
      await db
        .from('gym_equipment')
        .insert(unique.map((equipment_id) => ({ gym_id: gymId, equipment_id, user_id: userId }))),
    );
  }
}

async function deactivateOthers(db: SupabaseClient, userId: string, keepId?: string) {
  let q = db.from('gyms').update({ is_active: false }).eq('user_id', userId).eq('is_active', true);
  if (keepId) q = q.neq('id', keepId);
  check(await q);
}

export const gymRoutes = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await listGyms(c.var.db)))
  .post('/', valid('json', GymInput), async (c) => {
    const { db, userId } = c.var;
    const body = c.req.valid('json');
    if (body.isActive) await deactivateOthers(db, userId);
    const gym = check(
      await db
        .from('gyms')
        .insert({ user_id: userId, name: body.name, is_active: body.isActive })
        .select('*')
        .single(),
    );
    await setEquipment(db, userId, gym.id, body.equipmentIds);
    return c.json(toGym(gym, [...new Set(body.equipmentIds)]), 201);
  })
  .put('/:id', valid('json', GymInput), async (c) => {
    const { db, userId } = c.var;
    const id = c.req.param('id');
    const body = c.req.valid('json');
    const existing = check(await db.from('gyms').select('id').eq('id', id).maybeSingle());
    if (!existing) throw notFound('Gym');
    if (body.isActive) await deactivateOthers(db, userId, id);
    const gym = check(
      await db
        .from('gyms')
        .update({ name: body.name, is_active: body.isActive })
        .eq('id', id)
        .select('*')
        .single(),
    );
    await setEquipment(db, userId, id, body.equipmentIds);
    return c.json(toGym(gym, [...new Set(body.equipmentIds)]));
  });
