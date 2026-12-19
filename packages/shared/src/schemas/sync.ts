import * as v from 'valibot';
import { SYNC_BATCH_MAX } from '../app.ts';

/** Tables the client may write through /sync (append-mostly, client-generated ids). */
export const SYNC_TABLES = [
  'workout_sessions',
  'set_logs',
  'meal_logs',
  'water_logs',
  'sleep_logs',
  'body_metrics',
] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

export const SyncOp = v.object({
  opId: v.optional(v.string()),
  table: v.picklist(SYNC_TABLES),
  op: v.picklist(['upsert', 'delete']),
  row: v.pipe(
    v.record(v.string(), v.unknown()),
    v.check((r) => typeof r.id === 'string', 'row.id required'),
  ),
});
export type SyncOp = v.InferOutput<typeof SyncOp>;

export const SyncRequest = v.object({
  ops: v.pipe(v.array(SyncOp), v.minLength(1), v.maxLength(SYNC_BATCH_MAX)),
});
export const SyncResponse = v.object({
  applied: v.number(),
  rejected: v.array(
    v.object({ opId: v.optional(v.string()), index: v.number(), reason: v.string() }),
  ),
});
export type SyncResponse = v.InferOutput<typeof SyncResponse>;
