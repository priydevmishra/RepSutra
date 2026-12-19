/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import equipment from '@repsutra/seed/equipment.json';
import exercises from '@repsutra/seed/exercises.json';
import { createApp } from '../src/app.ts';
import type { Env } from '../src/env.ts';
import { fakeSupabase } from './fakeSupabase.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const env = {
  SUPABASE_URL: 'https://x',
  SUPABASE_ANON_KEY: 'a',
  ALLOWED_ORIGINS: '',
  LATEST_VERSION_CODE: '1',
  LATEST_APK_URL: '',
} as Env;

let tables: Record<string, Record<string, any>[]>;
const deleteUser = vi.fn(async (_id: string) => ({ data: {}, error: null }));
const app = createApp({
  verifyToken: async (t) => ({ sub: t === 'b' ? B : A }),
  userDb: (t) => fakeSupabase(tables, t === 'b' ? B : A),
  serviceDb: () => Object.assign(fakeSupabase(tables, null), { auth: { admin: { deleteUser } } }),
  ai: () => null,
  telegram: () => null,
});
const call = async (method: string, path: string, body?: unknown, token = 'a') => {
  const r = await app.request(
    `/v1${path}`,
    {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
  return { status: r.status, json: (r.status === 204 ? null : await r.json()) as any };
};

beforeEach(() => {
  deleteUser.mockClear();
  tables = {
    profiles: [A, B].map((id) => ({
      user_id: id,
      sex: 'male',
      birth_year: 2005,
      height_cm: 175,
      timezone: 'Asia/Kolkata',
      wake_time: '06:30:00',
      sleep_time: '23:00:00',
      gym_time: '18:00:00',
      gym_duration_min: 60,
      notify_channel: 'local',
    })),
    equipment: equipment.map((e) => ({ ...e })),
    exercises: exercises.map(({ equipment: _e, ...x }) => ({ ...x, user_id: null })),
    exercise_equipment: exercises.flatMap((x) =>
      x.equipment.map((eq) => ({ exercise_id: x.id, equipment_id: eq })),
    ),
  };
});

async function gym(token: string, equipmentIds: string[]) {
  return (await call('POST', '/gyms', { name: 'Gym', equipmentIds, isActive: true }, token)).json
    .id;
}

describe('split sharing', () => {
  it('shares a week by code; import swaps exercises the other gym lacks', async () => {
    const ga = await gym('a', ['barbell', 'flat_bench', 'dumbbells', 'adjustable_bench']);
    const plan = (await call('GET', `/plan?gymId=${ga}`)).json;
    const mon = plan.find((t: any) => t.isoWeekday === 1);
    await call('PUT', `/plan/${mon.id}`, {
      name: 'Chest',
      muscleGroups: ['chest'],
      isRestDay: false,
      exercises: [
        {
          id: crypto.randomUUID(),
          exerciseId: 'barbell_bench_press',
          position: 0,
          sets: 4,
          repsMin: 6,
          repsMax: 8,
          restSec: 120,
          targetWeightKg: 60,
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'incline_db_press',
          position: 1,
          sets: 3,
          repsMin: 8,
          repsMax: 12,
          restSec: 90,
          targetWeightKg: null,
        },
      ],
    });
    const share = await call('POST', '/splits/share', { gymId: ga });
    expect(share.status).toBe(201);
    expect(share.json.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(tables.shared_splits![0]!.payload.templates).toHaveLength(7);
    // No personal weights in the shared payload.
    expect(JSON.stringify(tables.shared_splits![0]!.payload)).not.toContain('targetWeightKg');

    const gb = await gym('b', ['dumbbells', 'adjustable_bench', 'flat_bench']);
    const imp = await call(
      'POST',
      '/splits/import',
      { code: share.json.code.toLowerCase(), gymId: gb },
      'b',
    );
    expect(imp.status).toBe(200);
    const monB = imp.json.plan.find((t: any) => t.isoWeekday === 1);
    expect(monB.name).toBe('Chest');
    expect(monB.exercises).toHaveLength(2);
    expect(monB.exercises[0].swappedFrom).toBe('barbell_bench_press');
    expect(monB.exercises[1].exerciseId).toBe('incline_db_press');
    expect(imp.json.swapped).toBe(1);
    expect(tables.template_exercises!.filter((e) => e.user_id === B)).toHaveLength(2);
  });

  it('rejects unknown and malformed codes', async () => {
    const gb = await gym('b', ['dumbbells']);
    expect((await call('POST', '/splits/import', { code: 'ZZZZZZ', gymId: gb }, 'b')).status).toBe(
      404,
    );
    expect((await call('POST', '/splits/import', { code: 'O0O0O0', gymId: gb }, 'b')).status).toBe(
      400,
    );
  });
});

describe('Health Connect import', () => {
  it('stores sleep and steps; a manual log for the same day wins', async () => {
    tables.sleep_logs = [
      {
        id: 'm',
        user_id: A,
        sleep_start: '2026-12-15T17:30:00Z',
        sleep_end: '2026-12-16T01:00:00Z',
        local_date: '2026-12-16',
        source: 'button',
      },
    ];
    const r = await call('POST', '/health/import', {
      sleep: [
        { start: '2026-12-14T17:45:00Z', end: '2026-12-15T01:15:00Z' }, // wakes 15 Dec
        { start: '2026-12-15T17:00:00Z', end: '2026-12-16T00:30:00Z' }, // 16 Dec: manual exists
      ],
      steps: [{ date: '2026-12-15', steps: 8421 }],
    });
    expect(r.json).toEqual({ sleep: 1, steps: 1 });
    expect(tables.sleep_logs!.find((s) => s.local_date === '2026-12-16')!.source).toBe('button');
    expect(tables.sleep_logs!.find((s) => s.local_date === '2026-12-15')!.source).toBe(
      'health_connect',
    );

    // Re-import updates the same rows instead of adding more.
    await call('POST', '/health/import', {
      sleep: [{ start: '2026-12-14T18:00:00Z', end: '2026-12-15T01:15:00Z' }],
      steps: [{ date: '2026-12-15', steps: 9000 }],
    });
    expect(tables.sleep_logs).toHaveLength(2);
    expect(tables.daily_steps).toEqual([
      expect.objectContaining({ local_date: '2026-12-15', steps: 9000 }),
    ]);
  });
});

describe('export and delete account', () => {
  it('exports only the caller’s rows', async () => {
    tables.water_logs = [
      { id: '1', user_id: A, ml: 250, logged_at: '2026-12-16T01:00:00Z' },
      { id: '2', user_id: B, ml: 500, logged_at: '2026-12-16T01:00:00Z' },
    ];
    const r = await call('GET', '/me/export');
    expect(r.status).toBe(200);
    expect(r.json.water_logs).toEqual([expect.objectContaining({ id: '1' })]);
    expect(r.json.profiles).toHaveLength(1);
  });

  it('deletes the auth user (rows cascade)', async () => {
    const r = await call('DELETE', '/me', undefined, 'b');
    expect(r.status).toBe(204);
    expect(deleteUser).toHaveBeenCalledWith(B);
  });
});
