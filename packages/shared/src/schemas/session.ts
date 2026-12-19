import * as v from 'valibot';
import { IsoDateTime, Slug, Uuid } from './common.ts';

export const SessionCreate = v.object({
  id: Uuid,
  templateId: v.nullable(Uuid),
  gymId: v.nullable(Uuid),
  startedAt: IsoDateTime,
});

export const SessionPatch = v.object({
  endedAt: v.nullable(IsoDateTime),
  status: v.picklist(['active', 'done', 'abandoned']),
  activeMinutes: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(600))),
  metAvg: v.optional(v.pipe(v.number(), v.minValue(1), v.maxValue(15))),
});

export const SetLogInput = v.object({
  id: Uuid,
  exerciseId: Slug,
  setNo: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(20)),
  reps: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  weightKg: v.pipe(v.number(), v.minValue(0), v.maxValue(1000)),
  loggedAt: IsoDateTime,
});
export type SetLogInput = v.InferOutput<typeof SetLogInput>;
