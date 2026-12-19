import { Hono } from 'hono';
import {
  BodyMetricInput,
  FavouriteInput,
  MealInput,
  SleepEvent,
  WaterInput,
} from '@repsutra/shared/schemas';
import { addDaysYmd, dayBounds, localDate, sumItems } from '@repsutra/shared';
import type { AppEnv } from '../env.ts';
import { badRequest, check, notFound } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { dayTotals, metricsFor, toSleep } from '../services/day.ts';
import { loadProfile } from '../services/profile.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const toMeal = (r: Row) => ({
  id: r.id,
  eatenAt: r.eaten_at,
  mealSlot: r.meal_slot,
  description: r.description,
  items: r.items,
  kcal: Number(r.kcal),
  proteinG: Number(r.protein_g),
  carbsG: Number(r.carbs_g),
  fatG: Number(r.fat_g),
  source: r.source,
});

const ymdOr = (q: string | undefined, tz: string) =>
  q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : localDate(tz);

export const mealRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const { db, userId } = c.var;
    const p = await loadProfile(db, userId);
    const date = ymdOr(c.req.query('date'), p.timezone);
    const { start, end } = dayBounds(p.timezone, date);
    const rows =
      check(
        await db
          .from('meal_logs')
          .select('*')
          .eq('user_id', userId)
          .gte('eaten_at', start.toISOString())
          .lt('eaten_at', end.toISOString())
          .order('eaten_at'),
      ) ?? [];
    return c.json({
      date,
      meals: rows.map(toMeal),
      totals: await dayTotals(db, userId, p.timezone, date),
    });
  })
  .post('/', valid('json', MealInput), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    const t = sumItems(b.items);
    const row = check(
      await db
        .from('meal_logs')
        .upsert({
          id: b.id,
          user_id: userId,
          eaten_at: b.eatenAt,
          meal_slot: b.mealSlot,
          description: b.description,
          items: b.items,
          kcal: t.kcal,
          protein_g: t.proteinG,
          carbs_g: t.carbsG,
          fat_g: t.fatG,
          source: b.source,
        })
        .select('*')
        .single(),
    );
    return c.json(toMeal(row), 201);
  })
  .get('/recent', async (c) => {
    const { db, userId } = c.var;
    const rows =
      check(
        await db
          .from('meal_logs')
          .select('items, eaten_at')
          .eq('user_id', userId)
          .order('eaten_at', { ascending: false })
          .limit(40),
      ) ?? [];
    const seen = new Map<string, Row>();
    for (const r of rows)
      for (const it of (r.items ?? []) as Row[])
        if (it?.food && !seen.has(it.food.toLowerCase())) seen.set(it.food.toLowerCase(), it);
    return c.json([...seen.values()].slice(0, 15));
  })
  .delete('/:id', async (c) => {
    check(await c.var.db.from('meal_logs').delete().eq('id', c.req.param('id')));
    return c.body(null, 204);
  });

export const favouriteRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const rows =
      check(
        await c.var.db
          .from('food_favourites')
          .select('*')
          .order('use_count', { ascending: false })
          .limit(50),
      ) ?? [];
    return c.json(
      rows.map((r: Row) => ({
        id: r.id,
        name: r.name,
        quantity: r.quantity === null ? null : Number(r.quantity),
        unit: r.unit,
        kcal: Number(r.kcal),
        proteinG: Number(r.protein_g ?? 0),
        carbsG: Number(r.carbs_g ?? 0),
        fatG: Number(r.fat_g ?? 0),
        useCount: r.use_count,
      })),
    );
  })
  .post('/', valid('json', FavouriteInput), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    const row = check(
      await db
        .from('food_favourites')
        .insert({
          user_id: userId,
          name: b.name,
          quantity: b.quantity ?? null,
          unit: b.unit ?? null,
          kcal: b.kcal,
          protein_g: b.proteinG ?? 0,
          carbs_g: b.carbsG ?? 0,
          fat_g: b.fatG ?? 0,
        })
        .select('*')
        .single(),
    );
    return c.json({ id: row.id, name: row.name }, 201);
  })
  .post('/:id/use', async (c) => {
    const { db } = c.var;
    const row = check(
      await db
        .from('food_favourites')
        .select('id, use_count')
        .eq('id', c.req.param('id'))
        .maybeSingle(),
    ) as Row | null;
    if (!row) throw notFound('Favourite');
    check(
      await db
        .from('food_favourites')
        .update({ use_count: (row.use_count ?? 0) + 1 })
        .eq('id', row.id),
    );
    return c.body(null, 204);
  })
  .delete('/:id', async (c) => {
    check(await c.var.db.from('food_favourites').delete().eq('id', c.req.param('id')));
    return c.body(null, 204);
  });

export const waterRoutes = new Hono<AppEnv>()
  .post('/', valid('json', WaterInput), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    check(
      await db
        .from('water_logs')
        .upsert({ id: b.id, user_id: userId, ml: b.ml, logged_at: b.loggedAt }),
    );
    return c.json({ id: b.id, ml: b.ml, loggedAt: b.loggedAt }, 201);
  })
  .get('/', async (c) => {
    const { db, userId } = c.var;
    const p = await loadProfile(db, userId);
    const date = ymdOr(c.req.query('date'), p.timezone);
    const { start, end } = dayBounds(p.timezone, date);
    const rows =
      check(
        await db
          .from('water_logs')
          .select('*')
          .eq('user_id', userId)
          .gte('logged_at', start.toISOString())
          .lt('logged_at', end.toISOString())
          .order('logged_at'),
      ) ?? [];
    return c.json({
      date,
      logs: rows.map((r: Row) => ({ id: r.id, ml: r.ml, loggedAt: r.logged_at })),
      totalMl: rows.reduce((a: number, r: Row) => a + r.ml, 0),
    });
  });

export const sleepRoutes = new Hono<AppEnv>()
  .post('/start', valid('json', SleepEvent), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    const at = b.at ?? new Date().toISOString();
    // Close nothing silently: an older open log is replaced by the new bedtime.
    const open = check(
      await db
        .from('sleep_logs')
        .select('id')
        .eq('user_id', userId)
        .is('sleep_end', null)
        .limit(1)
        .maybeSingle(),
    ) as Row | null;
    const id = open?.id ?? b.id ?? crypto.randomUUID();
    const row = check(
      await db
        .from('sleep_logs')
        .upsert({
          id,
          user_id: userId,
          sleep_start: at,
          sleep_end: null,
          local_date: null,
          source: b.source,
        })
        .select('*')
        .single(),
    );
    return c.json(toSleep(row), 201);
  })
  .post('/end', valid('json', SleepEvent), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    const p = await loadProfile(db, userId);
    const at = b.at ?? new Date().toISOString();
    const open = check(
      await db
        .from('sleep_logs')
        .select('*')
        .eq('user_id', userId)
        .is('sleep_end', null)
        .order('sleep_start', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ) as Row | null;
    if (!open && !b.start) throw badRequest('No open sleep log: send the bedtime as `start`');
    const start = open?.sleep_start ?? b.start!;
    if (Date.parse(at) <= Date.parse(start)) throw badRequest('Wake time must be after bedtime');
    const ymd = localDate(p.timezone, new Date(at));
    // One log per wake-up day: replace any earlier log for that day.
    check(
      await db
        .from('sleep_logs')
        .delete()
        .eq('user_id', userId)
        .eq('local_date', ymd)
        .neq('id', open?.id ?? '00000000-0000-0000-0000-000000000000'),
    );
    const row = check(
      await db
        .from('sleep_logs')
        .upsert({
          id: open?.id ?? b.id ?? crypto.randomUUID(),
          user_id: userId,
          sleep_start: start,
          sleep_end: at,
          local_date: ymd,
          source: open?.source ?? b.source,
        })
        .select('*')
        .single(),
    );
    return c.json(toSleep(row));
  })
  .get('/', async (c) => {
    const { db, userId } = c.var;
    const p = await loadProfile(db, userId);
    const to = ymdOr(c.req.query('to'), p.timezone);
    const from =
      ymdOr(c.req.query('from'), p.timezone) === to && !c.req.query('from')
        ? addDaysYmd(to, -6)
        : ymdOr(c.req.query('from'), p.timezone);
    const rows =
      check(
        await db
          .from('sleep_logs')
          .select('*')
          .eq('user_id', userId)
          .gte('local_date', from)
          .lte('local_date', to)
          .order('local_date'),
      ) ?? [];
    return c.json({
      from,
      to,
      targetHours: p.sleepTargetHours,
      logs: rows.map(toSleep),
      metrics: metricsFor(rows, p.timezone),
    });
  });

export const bodyRoutes = new Hono<AppEnv>()
  .post('/', valid('json', BodyMetricInput), async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    const row = check(
      await db
        .from('body_metrics')
        .upsert({
          id: b.id ?? crypto.randomUUID(),
          user_id: userId,
          weight_kg: b.weightKg,
          body_fat_pct: b.bodyFatPct ?? null,
          measured_at: b.measuredAt ?? new Date().toISOString(),
        })
        .select('*')
        .single(),
    );
    return c.json(
      { id: row.id, weightKg: Number(row.weight_kg), measuredAt: row.measured_at },
      201,
    );
  })
  .get('/', async (c) => {
    const { db, userId } = c.var;
    const from = c.req.query('from') ?? new Date(Date.now() - 90 * 86_400_000).toISOString();
    const rows =
      check(
        await db
          .from('body_metrics')
          .select('*')
          .eq('user_id', userId)
          .gte('measured_at', from)
          .order('measured_at'),
      ) ?? [];
    return c.json(
      rows.map((r: Row) => ({
        id: r.id,
        weightKg: Number(r.weight_kg),
        bodyFatPct: r.body_fat_pct === null ? null : Number(r.body_fat_pct),
        measuredAt: r.measured_at,
      })),
    );
  });
