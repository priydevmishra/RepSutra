import { Hono } from 'hono';
import {
  SyncRequest,
  type SyncOp,
  type SyncResponse,
  type SyncTable,
} from '@repsutra/shared/schemas';
import type { AppEnv } from '../env.ts';
import { valid } from '../lib/validate.ts';

/** Columns the client may write per table (snake_case DB names). user_id is always forced. */
const COLUMNS: Record<SyncTable, string[]> = {
  workout_sessions: [
    'id',
    'gym_id',
    'template_id',
    'started_at',
    'ended_at',
    'active_minutes',
    'kcal_burned',
    'status',
  ],
  set_logs: ['id', 'session_id', 'exercise_id', 'set_no', 'reps', 'weight_kg', 'logged_at'],
  meal_logs: [
    'id',
    'eaten_at',
    'meal_slot',
    'description',
    'items',
    'kcal',
    'protein_g',
    'carbs_g',
    'fat_g',
    'source',
  ],
  water_logs: ['id', 'logged_at', 'ml'],
  sleep_logs: ['id', 'sleep_start', 'sleep_end', 'local_date', 'source', 'quality'],
  body_metrics: ['id', 'measured_at', 'weight_kg', 'body_fat_pct'],
};

function clean(table: SyncTable, row: Record<string, unknown>, userId: string) {
  const out: Record<string, unknown> = { user_id: userId };
  for (const col of COLUMNS[table]) if (col in row) out[col] = row[col];
  return out;
}

/**
 * Idempotent batch apply. Consecutive ops on the same table+op are grouped into one request
 * (keeps the Worker under its subrequest limit); a failed group is retried row by row so only
 * the bad rows are rejected.
 */
export const syncRoutes = new Hono<AppEnv>().post('/', valid('json', SyncRequest), async (c) => {
  const { db, userId } = c.var;
  const { ops } = c.req.valid('json');
  const result: SyncResponse = { applied: 0, rejected: [] };

  const groups: { table: SyncTable; op: SyncOp['op']; items: { index: number; op: SyncOp }[] }[] =
    [];
  ops.forEach((op, index) => {
    const last = groups[groups.length - 1];
    if (last && last.table === op.table && last.op === op.op) last.items.push({ index, op });
    else groups.push({ table: op.table, op: op.op, items: [{ index, op }] });
  });

  const run = async (table: SyncTable, kind: SyncOp['op'], rows: Record<string, unknown>[]) => {
    if (kind === 'upsert') {
      return (
        await db.from(table).upsert(
          rows.map((r) => clean(table, r, userId)),
          { onConflict: 'id' },
        )
      ).error;
    }
    return (
      await db
        .from(table)
        .delete()
        .in(
          'id',
          rows.map((r) => r.id as string),
        )
    ).error;
  };

  for (const g of groups) {
    const err = await run(
      g.table,
      g.op,
      g.items.map((i) => i.op.row),
    );
    if (!err) {
      result.applied += g.items.length;
      continue;
    }
    if (g.items.length === 1) {
      result.rejected.push({
        opId: g.items[0]!.op.opId,
        index: g.items[0]!.index,
        reason: err.message,
      });
      continue;
    }
    for (const it of g.items) {
      const e = await run(g.table, g.op, [it.op.row]);
      if (e) result.rejected.push({ opId: it.op.opId, index: it.index, reason: e.message });
      else result.applied++;
    }
  }
  return c.json(result);
});
