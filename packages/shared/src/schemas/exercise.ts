import * as v from 'valibot';
import { Slug } from './common.ts';

export const CustomExerciseInput = v.strictObject({
  name: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(80)),
  kind: v.picklist(['compound', 'isolation', 'cardio', 'core']),
  primaryMuscles: v.pipe(
    v.array(v.pipe(v.string(), v.maxLength(30))),
    v.minLength(1),
    v.maxLength(4),
  ),
  secondaryMuscles: v.optional(
    v.pipe(v.array(v.pipe(v.string(), v.maxLength(30))), v.maxLength(6)),
    [],
  ),
  equipmentIds: v.optional(v.pipe(v.array(Slug), v.maxLength(5)), []),
  met: v.optional(v.pipe(v.number(), v.minValue(1), v.maxValue(15)), 3.5),
  instructions: v.optional(
    v.pipe(v.array(v.pipe(v.string(), v.maxLength(160))), v.maxLength(5)),
    [],
  ),
});
export type CustomExerciseInput = v.InferOutput<typeof CustomExerciseInput>;
