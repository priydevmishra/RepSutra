import * as v from 'valibot';
import { IsoDateTime, Uuid } from './common.ts';
import { AI_TEXT_MAX } from '../app.ts';

const g = (max: number) => v.pipe(v.number(), v.minValue(0), v.maxValue(max));

export const FoodItemSchema = v.object({
  food: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(80)),
  quantity: g(100),
  unit: v.pipe(v.string(), v.maxLength(20)),
  grams: v.optional(g(3000)),
  kcal: g(5000),
  protein_g: g(500),
  carbs_g: g(1000),
  fat_g: g(500),
  confidence: v.optional(g(1)),
});

export const MealInput = v.object({
  id: Uuid,
  eatenAt: IsoDateTime,
  mealSlot: v.pipe(v.string(), v.minLength(1), v.maxLength(30)),
  description: v.optional(v.pipe(v.string(), v.maxLength(AI_TEXT_MAX)), ''),
  items: v.pipe(v.array(FoodItemSchema), v.minLength(1), v.maxLength(20)),
  source: v.picklist(['manual', 'ai_parsed', 'ai_plan', 'favourite']),
});
export type MealInput = v.InferOutput<typeof MealInput>;

export const FavouriteInput = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(80)),
  quantity: v.optional(g(100)),
  unit: v.optional(v.pipe(v.string(), v.maxLength(20))),
  kcal: g(5000),
  proteinG: v.optional(g(500)),
  carbsG: v.optional(g(1000)),
  fatG: v.optional(g(500)),
});

export const WaterInput = v.object({
  id: Uuid,
  ml: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(3000)),
  loggedAt: IsoDateTime,
});

export const SleepEvent = v.object({
  id: v.optional(Uuid),
  at: v.optional(IsoDateTime),
  /** For "I'm up" with no open log: when the user went to bed. */
  start: v.optional(IsoDateTime),
  source: v.optional(v.picklist(['button', 'notification', 'telegram', 'prompt']), 'button'),
});

export const BodyMetricInput = v.object({
  id: v.optional(Uuid),
  weightKg: v.pipe(v.number(), v.minValue(25), v.maxValue(300)),
  bodyFatPct: v.optional(v.pipe(v.number(), v.minValue(2), v.maxValue(70))),
  measuredAt: v.optional(IsoDateTime),
});

export const AiTextInput = v.object({
  text: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(AI_TEXT_MAX)),
});
export const DateInput = v.object({ date: v.pipe(v.string(), v.isoDate()) });

/** Health Connect import: merged sleep sessions and daily step totals (Phase 5). */
export const HealthImport = v.object({
  sleep: v.optional(
    v.pipe(v.array(v.object({ start: IsoDateTime, end: IsoDateTime })), v.maxLength(60)),
    [],
  ),
  steps: v.optional(
    v.pipe(
      v.array(
        v.object({
          date: v.pipe(v.string(), v.isoDate()),
          steps: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(200000)),
        }),
      ),
      v.maxLength(60),
    ),
    [],
  ),
});
export type HealthImport = v.InferOutput<typeof HealthImport>;
