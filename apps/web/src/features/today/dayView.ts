import { localDate } from '@repsutra/shared';
import type { OutboxOp } from '../../lib/db.ts';
import type { Totals } from '../../lib/queries.ts';

/** Add logs that are still in the outbox (offline or not yet synced) to the server totals for `ymd`. */
export function withPending(totals: Totals, ops: OutboxOp[], tz: string, ymd: string): Totals {
  const t = { ...totals };
  const deleted = new Set(ops.filter((o) => o.op === 'delete').map((o) => o.row.id as string));
  for (const o of ops) {
    if (o.op !== 'upsert' || deleted.has(o.row.id as string)) continue;
    if (o.table === 'water_logs' && localDate(tz, new Date(o.row.logged_at as string)) === ymd)
      t.waterMl += Number(o.row.ml);
    if (o.table === 'meal_logs' && localDate(tz, new Date(o.row.eaten_at as string)) === ymd) {
      t.kcalIn += Number(o.row.kcal);
      t.proteinG += Number(o.row.protein_g);
      t.carbsG += Number(o.row.carbs_g);
      t.fatG += Number(o.row.fat_g);
    }
  }
  return t;
}
