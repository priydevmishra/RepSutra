import { Hono } from 'hono';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AiTextInput, DateInput, MealPlanInput } from '@repsutra/shared/schemas';
import {
  dayBounds,
  dayTimeline,
  extraSteps,
  isoWeekday,
  localClock,
  localDate,
  remaining,
  toMinutes,
} from '@repsutra/shared';
import type { AppEnv, Deps } from '../env.ts';
import { AppError, check } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { inputHash, type AiResult } from '../services/ai.ts';
import { computeTargets, latestWeight } from '../services/calorie.ts';
import { activeGymId } from '../services/catalog.ts';
import { dayTotals } from '../services/day.ts';
import { loadPlan } from '../services/plan.ts';
import { loadProfile } from '../services/profile.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Cache per user per day in ai_suggestions (service role: the table has no client policies),
 * enforce AI_DAILY_LIMIT, log token usage. Fallback answers are never cached.
 */
async function cached<T>(
  svc: SupabaseClient,
  p: { userId: string; kind: string; input: unknown; day: string; tz: string; limit: number },
  run: () => Promise<AiResult<T>>,
): Promise<T & { cached?: boolean; fallback?: boolean }> {
  const hash = await inputHash(p.kind, { input: p.input, day: p.day });
  const hit = check(
    await svc
      .from('ai_suggestions')
      .select('response')
      .eq('user_id', p.userId)
      .eq('kind', p.kind)
      .eq('input_hash', hash)
      .maybeSingle(),
  ) as { response: T } | null;
  if (hit) return { ...hit.response, cached: true };
  const { start } = dayBounds(p.tz, p.day);
  const used = (
    check(
      await svc
        .from('ai_suggestions')
        .select('id')
        .eq('user_id', p.userId)
        .gte('created_at', start.toISOString()),
    ) ?? []
  ).length;
  if (used >= p.limit)
    throw new AppError(429, 'ai_limit', `Daily AI limit reached (${p.limit}). Try again tomorrow.`);
  const r = await run();
  console.log(
    JSON.stringify({ ai: p.kind, user: p.userId, tokens: r.tokens, fallback: r.fallback }),
  );
  if (!r.fallback) {
    check(
      await svc.from('ai_suggestions').upsert(
        {
          user_id: p.userId,
          kind: p.kind,
          input_hash: hash,
          response: r.data,
          tokens: r.tokens,
          created_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,kind,input_hash' },
      ),
    );
  }
  return { ...(r.data as T), fallback: r.fallback };
}

async function dayContext(c: { var: AppEnv['Variables'] }, date: string) {
  const { db, userId } = c.var;
  const [profile, weightKg, gymId] = await Promise.all([
    loadProfile(db, userId),
    latestWeight(db, userId),
    activeGymId(db, userId),
  ]);
  const plan = gymId ? await loadPlan(db, userId, gymId) : [];
  const t = plan.find((x) => x.isoWeekday === isoWeekday(date));
  const gymDay = !!t && !t.isRestDay && t.exercises.length > 0;
  const targets = computeTargets(profile, weightKg, gymDay);
  const totals = await dayTotals(db, userId, profile.timezone, date);
  const timeline = dayTimeline({
    wake: profile.wakeTime,
    sleep: profile.sleepTime,
    gymTime: gymDay ? profile.gymTime : null,
    gymMinutes: profile.gymDurationMin,
  });
  const { start, end } = dayBounds(profile.timezone, date);
  const meals = (check(
    await db
      .from('meal_logs')
      .select('meal_slot, items')
      .eq('user_id', userId)
      .gte('eaten_at', start.toISOString())
      .lt('eaten_at', end.toISOString()),
  ) ?? []) as any[];
  const isToday = date === localDate(profile.timezone);
  const nowMin = toMinutes(localClock(profile.timezone, new Date()));
  const logged = new Set(meals.map((m) => m.meal_slot));
  const open = timeline.filter(
    (s) =>
      s.kind === 'meal' && !logged.has(s.slot) && (!isToday || toMinutes(s.time) >= nowMin - 30),
  );
  return {
    profile,
    weightKg: weightKg ?? 70,
    targets,
    totals,
    open,
    eaten: meals.flatMap((m) => (m.items ?? []).map((i: any) => String(i.food))),
  };
}

export const aiRoutes = (deps: Deps) =>
  new Hono<AppEnv>()
    .use('*', async (c, next) => {
      if (!deps.ai(c.env)) throw new AppError(503, 'ai_unavailable', 'AI is not configured');
      await next();
    })
    .post('/parse-food', valid('json', AiTextInput), async (c) => {
      const { db, userId } = c.var;
      const { text } = c.req.valid('json');
      // Favourites hold confirmed values: use them before calling the AI.
      const favs = (check(await db.from('food_favourites').select('*').eq('user_id', userId)) ??
        []) as any[];
      const fav = favs.find((f) => f.name.trim().toLowerCase() === text.toLowerCase());
      if (fav) {
        return c.json({
          items: [
            {
              food: fav.name,
              quantity: Number(fav.quantity ?? 1),
              unit: fav.unit ?? 'serving',
              kcal: Number(fav.kcal),
              protein_g: Number(fav.protein_g ?? 0),
              carbs_g: Number(fav.carbs_g ?? 0),
              fat_g: Number(fav.fat_g ?? 0),
              confidence: 1,
            },
          ],
          fromFavourite: true,
        });
      }
      const profile = await loadProfile(db, userId);
      const input = { text, diet_type: profile.dietType };
      const out = await cached(
        deps.serviceDb(c.env),
        {
          userId,
          kind: 'parse_food',
          input,
          day: localDate(profile.timezone),
          tz: profile.timezone,
          limit: Number(c.env.AI_DAILY_LIMIT ?? 30),
        },
        () => deps.ai(c.env)!.parseFood(input),
      );
      return c.json(out);
    })
    .post('/meal-plan', valid('json', MealPlanInput), async (c) => {
      const { userId } = c.var;
      const b = c.req.valid('json');
      const ctx = await dayContext(c, b.date);
      if (!ctx.targets) throw new AppError(400, 'no_targets', 'Add your body stats first');
      const left = remaining(
        {
          kcal: ctx.targets.kcal,
          proteinG: ctx.targets.proteinG,
          carbsG: ctx.targets.carbsG,
          fatG: ctx.targets.fatG,
        },
        {
          kcal: ctx.totals.kcalIn,
          proteinG: ctx.totals.proteinG,
          carbsG: ctx.totals.carbsG,
          fatG: ctx.totals.fatG,
        },
      );
      let slots = ctx.open;
      if (b.slot) slots = slots.filter((s) => s.slot === b.slot);
      if (!slots.length || left.kcal < 50)
        return c.json({ meals: [], message: 'Nothing left to plan for today.' });
      // Each slot's share of what's left, re-normalised over the open slots.
      const shareSum = ctx.open.reduce((a, s) => a + (s.kcalShare ?? 0), 0) || 1;
      const kcalForSlots = b.slot
        ? Math.round((left.kcal * (slots[0]!.kcalShare ?? 0)) / shareSum)
        : left.kcal;
      const input = {
        remaining: {
          kcal: kcalForSlots,
          protein_g: Math.round((left.proteinG * kcalForSlots) / Math.max(1, left.kcal)),
          carbs_g: Math.round((left.carbsG * kcalForSlots) / Math.max(1, left.kcal)),
          fat_g: Math.round((left.fatG * kcalForSlots) / Math.max(1, left.kcal)),
        },
        slots: slots.map((s) => ({
          slot: s.slot,
          time: s.time,
          kcal_share: Math.round(((s.kcalShare ?? 0) / shareSum) * 100) / 100,
          is_pre_workout: !!s.isPreWorkout,
          is_post_workout: !!s.isPostWorkout,
        })),
        diet_type: ctx.profile.dietType,
        eaten_today: ctx.eaten.slice(0, 20),
        avoid: b.avoid,
      };
      const out = await cached(
        deps.serviceDb(c.env),
        {
          userId,
          kind: 'meal_plan',
          input,
          day: b.date,
          tz: ctx.profile.timezone,
          limit: Number(c.env.AI_DAILY_LIMIT ?? 30),
        },
        () => deps.ai(c.env)!.mealPlan(input),
      );
      return c.json(out);
    })
    .post('/over-budget', valid('json', DateInput), async (c) => {
      const { userId } = c.var;
      const { date } = c.req.valid('json');
      const ctx = await dayContext(c, date);
      if (!ctx.targets) throw new AppError(400, 'no_targets', 'Add your body stats first');
      const kcalOver = Math.round(ctx.totals.kcalIn - ctx.targets.kcal);
      const steps = extraSteps({ kcalOver, weightKg: ctx.weightKg });
      if (kcalOver <= 150)
        return c.json({
          extraSteps: 0,
          kcalOver: Math.max(0, kcalOver),
          message: "You're within your target today.",
          adjustedMeals: [],
        });
      const input = {
        kcal_over: kcalOver,
        extra_steps: steps,
        remaining_slots: ctx.open.map((s) => ({ slot: s.slot, time: s.time })),
        diet_type: ctx.profile.dietType,
      };
      const out = await cached(
        deps.serviceDb(c.env),
        {
          userId,
          kind: 'over_budget',
          input,
          day: date,
          tz: ctx.profile.timezone,
          limit: Number(c.env.AI_DAILY_LIMIT ?? 30),
        },
        () => deps.ai(c.env)!.overBudget(input),
      );
      return c.json({
        extraSteps: steps,
        kcalOver,
        message: out.message,
        adjustedMeals: out.adjusted_meals,
        fallback: out.fallback,
      });
    });
