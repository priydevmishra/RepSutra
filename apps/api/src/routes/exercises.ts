import { Hono } from 'hono';
import { CustomExerciseInput } from '@repsutra/shared/schemas';
import { GROUP_MUSCLES } from '@repsutra/shared';
import type { AppEnv } from '../env.ts';
import { badRequest, check } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { activeGymId, loadAvailable, loadExercises } from '../services/catalog.ts';
import { toExercise } from '../services/mappers.ts';

export const exerciseRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const { db, userId } = c.var;
    const all = c.req.query('all') === '1';
    const gymId = all ? null : c.req.query('gymId') || (await activeGymId(db, userId));
    let list = gymId ? (await loadAvailable(db, gymId)).available : await loadExercises(db);
    const muscle = c.req.query('muscle');
    if (muscle) {
      const muscles = GROUP_MUSCLES[muscle] ?? [muscle];
      list = list.filter((e) => e.primaryMuscles.some((m) => muscles.includes(m)));
    }
    const q = c.req.query('q')?.trim().toLowerCase();
    if (q) list = list.filter((e) => e.name.toLowerCase().includes(q));
    return c.json(list.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name)));
  })
  .post('/', valid('json', CustomExerciseInput), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    if (b.equipmentIds.length) {
      const known = check(await db.from('equipment').select('id').in('id', b.equipmentIds)) ?? [];
      if (known.length !== new Set(b.equipmentIds).size) throw badRequest('Unknown equipment id');
    }
    const row = check(
      await db
        .from('exercises')
        .insert({
          user_id: userId,
          name: b.name,
          kind: b.kind,
          primary_muscles: b.primaryMuscles,
          secondary_muscles: b.secondaryMuscles,
          met: b.met,
          instructions: b.instructions,
          priority: 60,
        })
        .select('*')
        .single(),
    );
    const eq = [...new Set(b.equipmentIds)];
    if (eq.length)
      check(
        await db
          .from('exercise_equipment')
          .insert(eq.map((equipment_id) => ({ exercise_id: row.id, equipment_id }))),
      );
    return c.json(toExercise(row, eq), 201);
  })
  .get('/:id/last', async (c) => {
    const { db, userId } = c.var;
    const id = c.req.param('id');
    const exclude = c.req.query('excludeSession');
    let q = db
      .from('set_logs')
      .select('session_id, logged_at')
      .eq('user_id', userId)
      .eq('exercise_id', id)
      .order('logged_at', { ascending: false })
      .limit(1);
    if (exclude) q = q.neq('session_id', exclude);
    const last = check(await q.maybeSingle()) as { session_id: string } | null;
    if (!last) return c.json({ sets: [] });
    const sets =
      check(
        await db
          .from('set_logs')
          .select('set_no, reps, weight_kg')
          .eq('session_id', last.session_id)
          .eq('exercise_id', id)
          .order('set_no'),
      ) ?? [];
    return c.json({
      sessionId: last.session_id,
      sets: sets.map((s) => ({ setNo: s.set_no, reps: s.reps, weightKg: Number(s.weight_kg) })),
    });
  });
