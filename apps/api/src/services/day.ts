import type { SupabaseClient } from '@supabase/supabase-js';
import { dayBounds, localClock, localDate, sleepMetrics } from '@repsutra/shared';
import { check } from '../lib/errors.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export interface Totals {
  kcalIn: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  kcalBurned: number;
  sessionsDone: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Sums for one local day, computed in code from the raw logs. */
export async function dayTotals(
  db: SupabaseClient,
  userId: string,
  tz: string,
  ymd: string,
): Promise<Totals> {
  const { start, end } = dayBounds(tz, ymd);
  const [meals, water, sessions] = await Promise.all([
    db
      .from('meal_logs')
      .select('kcal, protein_g, carbs_g, fat_g')
      .eq('user_id', userId)
      .gte('eaten_at', start.toISOString())
      .lt('eaten_at', end.toISOString()),
    db
      .from('water_logs')
      .select('ml')
      .eq('user_id', userId)
      .gte('logged_at', start.toISOString())
      .lt('logged_at', end.toISOString()),
    db
      .from('workout_sessions')
      .select('kcal_burned, status')
      .eq('user_id', userId)
      .gte('started_at', start.toISOString())
      .lt('started_at', end.toISOString()),
  ]);
  const m: Row[] = check(meals) ?? [];
  const w: Row[] = check(water) ?? [];
  const s: Row[] = (check(sessions) ?? []).filter((x: Row) => x.status === 'done');
  const sum = (rows: Row[], k: string) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
  return {
    kcalIn: r1(sum(m, 'kcal')),
    proteinG: r1(sum(m, 'protein_g')),
    carbsG: r1(sum(m, 'carbs_g')),
    fatG: r1(sum(m, 'fat_g')),
    waterMl: sum(w, 'ml'),
    kcalBurned: r1(sum(s, 'kcal_burned')),
    sessionsDone: s.length,
  };
}

export const toSleep = (r: Row) => ({
  id: r.id as string,
  start: r.sleep_start as string,
  end: (r.sleep_end as string | null) ?? null,
  localDate: (r.local_date as string | null) ?? null,
  source: r.source as string,
});

/** Open log (if any) and the log that ended on `ymd` (last night). */
export async function sleepState(db: SupabaseClient, userId: string, tz: string, ymd: string) {
  const rows: Row[] =
    check(
      await db
        .from('sleep_logs')
        .select('*')
        .eq('user_id', userId)
        .order('sleep_start', { ascending: false })
        .limit(3),
    ) ?? [];
  const open = rows.find((r) => !r.sleep_end) ?? null;
  const last =
    rows.find(
      (r) => r.sleep_end && (r.local_date ?? localDate(tz, new Date(r.sleep_end))) === ymd,
    ) ?? null;
  return {
    open: open ? toSleep(open) : null,
    lastNight: last
      ? {
          ...toSleep(last),
          hours: r1((Date.parse(last.sleep_end) - Date.parse(last.sleep_start)) / 3_600_000),
          wake: localClock(tz, new Date(last.sleep_end)),
        }
      : null,
  };
}

export function metricsFor(rows: Row[], tz: string) {
  const closed = rows
    .filter((r) => r.sleep_end)
    .map((r) => ({ start: new Date(r.sleep_start), end: new Date(r.sleep_end) }));
  return sleepMetrics(closed, tz);
}
