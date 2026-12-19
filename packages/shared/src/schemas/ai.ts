import * as v from 'valibot';
import { FoodItemSchema } from './logs.ts';

/** Shapes the AI must return. Anything else is rejected and retried once. */
export const ParseFoodOutput = v.object({
  items: v.pipe(v.array(FoodItemSchema), v.maxLength(20)),
});
export type ParseFoodOutput = v.InferOutput<typeof ParseFoodOutput>;

export const PlannedMeal = v.object({
  slot: v.pipe(v.string(), v.maxLength(30)),
  time: v.pipe(v.string(), v.maxLength(5)),
  items: v.pipe(v.array(FoodItemSchema), v.minLength(1), v.maxLength(6)),
  total_kcal: v.pipe(v.number(), v.minValue(0), v.maxValue(5000)),
});
export const MealPlanOutput = v.object({ meals: v.pipe(v.array(PlannedMeal), v.maxLength(8)) });
export type MealPlanOutput = v.InferOutput<typeof MealPlanOutput>;

export const OverBudgetOutput = v.object({
  message: v.pipe(v.string(), v.maxLength(400)),
  adjusted_meals: v.pipe(v.array(PlannedMeal), v.maxLength(6)),
});
export type OverBudgetOutput = v.InferOutput<typeof OverBudgetOutput>;

export const WeeklySummaryOutput = v.object({
  wins: v.pipe(v.array(v.pipe(v.string(), v.maxLength(160))), v.minLength(1), v.maxLength(3)),
  focus: v.pipe(v.array(v.pipe(v.string(), v.maxLength(160))), v.minLength(1), v.maxLength(2)),
});
export type WeeklySummaryOutput = v.InferOutput<typeof WeeklySummaryOutput>;

export const MealPlanInput = v.object({
  date: v.pipe(v.string(), v.isoDate()),
  /** Only plan this slot (used by "Swap"). */
  slot: v.optional(v.pipe(v.string(), v.maxLength(30))),
  avoid: v.optional(v.pipe(v.array(v.pipe(v.string(), v.maxLength(80))), v.maxLength(10)), []),
});
