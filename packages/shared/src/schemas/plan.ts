import * as v from 'valibot';
import { Slug, Uuid } from './common.ts';

export const TemplateExerciseInput = v.object({
  id: Uuid,
  exerciseId: Slug,
  position: v.pipe(v.number(), v.integer(), v.minValue(0)),
  sets: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10)),
  repsMin: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  repsMax: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  restSec: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(600)),
  targetWeightKg: v.nullable(v.pipe(v.number(), v.minValue(0), v.maxValue(500))),
  isTimed: v.optional(v.boolean()),
  swappedFrom: v.optional(v.string()),
});

export const TemplateInput = v.pipe(
  v.object({
    name: v.pipe(v.string(), v.maxLength(60)),
    muscleGroups: v.pipe(v.array(v.pipe(v.string(), v.maxLength(30))), v.maxLength(10)),
    isRestDay: v.boolean(),
    exercises: v.pipe(v.array(TemplateExerciseInput), v.maxLength(15)),
  }),
  v.check((t) => t.exercises.every((e) => e.repsMin <= e.repsMax), 'repsMin must be ≤ repsMax'),
);
export type TemplateInput = v.InferOutput<typeof TemplateInput>;

export const ApplyStarterInput = v.object({
  gymId: Uuid,
  splitId: v.picklist(['bro', 'ppl', 'upper_lower', 'full_body_3', 'blank']),
});
export const SuggestInput = v.object({
  gymId: Uuid,
  muscleGroups: v.pipe(v.array(v.string()), v.minLength(1), v.maxLength(10)),
});
