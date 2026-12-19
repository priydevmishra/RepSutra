import { Hono } from 'hono';
import type { AppEnv } from '../env.ts';
import { check } from '../lib/errors.ts';
import { toEquipment } from '../services/mappers.ts';

export const equipmentRoutes = new Hono<AppEnv>().get('/', async (c) => {
  const rows = check(await c.var.db.from('equipment').select('*').order('sort'));
  c.header('Cache-Control', 'private, max-age=3600');
  return c.json((rows ?? []).map(toEquipment));
});
