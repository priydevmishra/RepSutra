import { Hono } from 'hono';
import { ProfileUpdate, ReminderPrefs } from '@repsutra/shared/schemas';
import type { AppEnv, Deps } from '../env.ts';
import { check, notFound } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { computeTargets, latestWeight } from '../services/calorie.ts';
import { fromProfileUpdate, toProfile } from '../services/mappers.ts';
import { syncReminders } from '../services/reminders.ts';

/** Fields that move the server reminder times or switch Telegram on/off. */
const REMINDER_FIELDS = [
  'notifyChannel',
  'timezone',
  'wakeTime',
  'sleepTime',
  'gymTime',
  'gymDurationMin',
];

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

export const meRoutes = (deps: Deps) =>
  new Hono<AppEnv>()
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
      const me = await loadMe(c);
      if (REMINDER_FIELDS.some((k) => k in body))
        await syncReminders(deps.serviceDb(c.env), userId, me.profile);
      return c.json(me);
    })
    .put('/reminders', valid('json', ReminderPrefs), async (c) => {
      const { userId } = c.var;
      const me = await loadMe(c);
      const count = await syncReminders(
        deps.serviceDb(c.env),
        userId,
        me.profile,
        c.req.valid('json'),
      );
      return c.json({ count });
    })
    .get('/export', async (c) => {
      // Everything the user owns, read as the user (RLS), as one JSON file.
      const { db, userId } = c.var;
      const tables = [
        'profiles',
        'body_metrics',
        'gyms',
        'gym_equipment',
        'workout_templates',
        'template_exercises',
        'workout_sessions',
        'set_logs',
        'meal_logs',
        'food_favourites',
        'water_logs',
        'sleep_logs',
        'daily_steps',
        'weekly_reports',
      ];
      const out: Record<string, unknown> = { exportedAt: new Date().toISOString(), userId };
      for (const t of tables) out[t] = check(await db.from(t).select('*')) ?? [];
      out.custom_exercises =
        check(await db.from('exercises').select('*').eq('user_id', userId)) ?? [];
      c.header('Content-Disposition', 'attachment; filename="repsutra-export.json"');
      return c.json(out);
    })
    .delete('/', async (c) => {
      // Deleting the auth user cascades to every table (all FKs are `on delete cascade`).
      const { error } = await deps.serviceDb(c.env).auth.admin.deleteUser(c.var.userId);
      if (error) throw new Error(error.message);
      return c.body(null, 204);
    })
    .get('/targets', async (c) => {
      const me = await loadMe(c);
      return c.json(me.targets);
    });
