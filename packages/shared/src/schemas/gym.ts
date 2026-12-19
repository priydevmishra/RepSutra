import * as v from 'valibot';
import { Slug } from './common.ts';

export const GymInput = v.strictObject({
  name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(60)),
  equipmentIds: v.pipe(v.array(Slug), v.maxLength(200)),
  isActive: v.optional(v.boolean(), true),
});
export type GymInput = v.InferOutput<typeof GymInput>;
