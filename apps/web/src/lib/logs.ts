import { localDate, sumItems, type FoodItem } from '@repsutra/shared';
import { uuid } from './ids.ts';
import { enqueue } from './sync.ts';

/** All daily logs are written locally first and synced through the outbox (works offline). */

export function logWater(ml: number, at = new Date()) {
  return enqueue('water_logs', 'upsert', {
    id: uuid(),
    ml: Math.round(ml),
    logged_at: at.toISOString(),
  });
}

export function logMeal(p: {
  slot: string;
  items: FoodItem[];
  source: 'manual' | 'ai_parsed' | 'ai_plan' | 'favourite';
  description?: string;
  at?: Date;
}) {
  const t = sumItems(p.items);
  return enqueue('meal_logs', 'upsert', {
    id: uuid(),
    eaten_at: (p.at ?? new Date()).toISOString(),
    meal_slot: p.slot,
    description: p.description ?? '',
    items: p.items,
    kcal: t.kcal,
    protein_g: t.proteinG,
    carbs_g: t.carbsG,
    fat_g: t.fatG,
    source: p.source,
  });
}

export const deleteMeal = (id: string) => enqueue('meal_logs', 'delete', { id });

export function logWeight(kg: number) {
  return enqueue('body_metrics', 'upsert', {
    id: uuid(),
    weight_kg: kg,
    measured_at: new Date().toISOString(),
  });
}

const OPEN_KEY = 'repsutra-sleep-open';
export interface OpenSleep {
  id: string;
  start: string;
}
export const getOpenSleep = (): OpenSleep | null =>
  JSON.parse(localStorage.getItem(OPEN_KEY) ?? 'null') as OpenSleep | null;

export async function sleepStart(source: 'button' | 'notification' = 'button', at = new Date()) {
  const open = { id: getOpenSleep()?.id ?? uuid(), start: at.toISOString() };
  localStorage.setItem(OPEN_KEY, JSON.stringify(open));
  await enqueue('sleep_logs', 'upsert', {
    id: open.id,
    sleep_start: open.start,
    sleep_end: null,
    local_date: null,
    source,
  });
}

/** Close the open log (local or server-known). With no open log, `start` (bedtime) is required. */
export async function sleepEnd(p: {
  tz: string;
  at?: Date;
  start?: Date;
  serverOpen?: OpenSleep | null;
  source?: 'button' | 'prompt';
}) {
  const at = p.at ?? new Date();
  const open = getOpenSleep() ?? p.serverOpen ?? null;
  const start = open?.start ?? p.start?.toISOString();
  if (!start) throw new Error('Bedtime needed');
  localStorage.removeItem(OPEN_KEY);
  await enqueue('sleep_logs', 'upsert', {
    id: open?.id ?? uuid(),
    sleep_start: start,
    sleep_end: at.toISOString(),
    local_date: localDate(p.tz, at),
    source: p.source ?? 'button',
  });
}
