import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { Env } from '../src/env.ts';
import { fakeSupabase } from './fakeSupabase.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const env = {
  SUPABASE_URL: 'https://x.supabase.co',
  SUPABASE_ANON_KEY: 'a',
  ALLOWED_ORIGINS: '',
  LATEST_VERSION_CODE: '1',
  LATEST_APK_URL: '',
} as Env;
let tables: Record<string, Record<string, unknown>[]>;
const app = createApp({
  verifyToken: async () => ({ sub: A }),
  userDb: () => fakeSupabase(tables, A),
  serviceDb: () => fakeSupabase(tables, A),
  ai: () => null,
  telegram: () => null,
});
const call = async (method: string, path: string, body?: unknown) => {
  const r = await app.request(
    `/v1${path}`,
    {
      method,
      headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
  return { status: r.status, json: r.status === 204 ? null : ((await r.json()) as any) }; // eslint-disable-line @typescript-eslint/no-explicit-any
};

beforeEach(() => {
  tables = {
    profiles: [
      {
        user_id: A,
        sex: 'male',
        birth_year: 2005,
        height_cm: 175,
        activity_level: 'moderate',
        goal: 'cut',
        timezone: 'Asia/Kolkata',
        wake_time: '06:30:00',
        sleep_time: '23:00:00',
        gym_time: '18:00:00',
        gym_duration_min: 60,
        sleep_target_hours: 8,
      },
    ],
    body_metrics: [{ id: 'w', user_id: A, weight_kg: 70, measured_at: '2026-12-01T00:00:00Z' }],
  };
});

describe('meals', () => {
  it('recomputes totals from items, ignoring client totals', async () => {
    const now = new Date().toISOString();
    const r = await call('POST', '/meals', {
      id: crypto.randomUUID(),
      eatenAt: now,
      mealSlot: 'lunch',
      items: [
        {
          food: 'roti',
          quantity: 2,
          unit: 'piece',
          kcal: 240,
          protein_g: 7,
          carbs_g: 44,
          fat_g: 4,
        },
        {
          food: 'dal',
          quantity: 1,
          unit: 'katori',
          kcal: 180,
          protein_g: 9,
          carbs_g: 25,
          fat_g: 5,
        },
      ],
      source: 'manual',
      kcal: 99999,
    });
    expect(r.status).toBe(201);
    expect(r.json).toMatchObject({ kcal: 420, proteinG: 16 });
    const day = await call('GET', '/meals');
    expect(day.json.meals).toHaveLength(1);
    expect(day.json.totals.kcalIn).toBe(420);
  });
  it('rejects empty items', async () => {
    expect(
      (
        await call('POST', '/meals', {
          id: crypto.randomUUID(),
          eatenAt: new Date().toISOString(),
          mealSlot: 'x',
          items: [],
          source: 'manual',
        })
      ).status,
    ).toBe(400);
  });
});

describe('water + favourites', () => {
  it('totals water for the local day', async () => {
    await call('POST', '/water', {
      id: crypto.randomUUID(),
      ml: 250,
      loggedAt: new Date().toISOString(),
    });
    await call('POST', '/water', {
      id: crypto.randomUUID(),
      ml: 500,
      loggedAt: new Date().toISOString(),
    });
    await call('POST', '/water', {
      id: crypto.randomUUID(),
      ml: 500,
      loggedAt: '2020-01-01T00:00:00Z',
    });
    expect((await call('GET', '/water')).json.totalMl).toBe(750);
  });
  it('favourites ordered by use', async () => {
    const a = await call('POST', '/favourites', { name: 'Curd', kcal: 100 });
    await call('POST', '/favourites', { name: 'Banana', kcal: 105 });
    await call('POST', `/favourites/${a.json.id}/use`);
    expect((await call('GET', '/favourites')).json[0].name).toBe('Curd');
  });
});

describe('sleep', () => {
  it('start then end sets local wake date; today anchors timeline on wake', async () => {
    const bed = new Date(Date.now() - 8 * 3_600_000).toISOString();
    expect((await call('POST', '/sleep/start', { at: bed })).status).toBe(201);
    const end = await call('POST', '/sleep/end', {});
    expect(end.json.end).toBeTruthy();
    expect(end.json.localDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const today = await call('GET', '/today');
    expect(today.json.sleep.lastNight.hours).toBeCloseTo(8, 0);
    expect(today.json.wake).toBe(today.json.sleep.lastNight.wake);
    expect(today.json.totals).toMatchObject({ kcalIn: 0, waterMl: 0 });
    const list = await call('GET', '/sleep');
    expect(list.json.logs).toHaveLength(1);
    expect(list.json.metrics.avgHours).toBeCloseTo(8, 0);
  });
  it('end without open log needs a start', async () => {
    expect((await call('POST', '/sleep/end', {})).status).toBe(400);
    const r = await call('POST', '/sleep/end', {
      start: new Date(Date.now() - 7 * 3_600_000).toISOString(),
    });
    expect(r.status).toBe(200);
  });
});

describe('body metrics', () => {
  it('logs and lists weight', async () => {
    await call('POST', '/body-metrics', { weightKg: 71.2 });
    const r = await call('GET', '/body-metrics?from=2020-01-01T00:00:00Z');
    expect(r.json.map((x: { weightKg: number }) => x.weightKg)).toEqual([70, 71.2]);
  });
});
