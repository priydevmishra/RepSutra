import { beforeEach, describe, expect, it } from 'vitest';
import equipment from '@repsutra/seed/equipment.json';
import exercises from '@repsutra/seed/exercises.json';
import { createApp } from '../src/app.ts';
import type { Env } from '../src/env.ts';
import { fakeSupabase } from './fakeSupabase.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const env: Env = {
  SUPABASE_URL: 'https://x.supabase.co',
  SUPABASE_ANON_KEY: 'anon',
  ALLOWED_ORIGINS: 'https://localhost',
  LATEST_VERSION_CODE: '3',
  LATEST_APK_URL: 'https://example.com/app.apk',
};

let tables: Record<string, Record<string, unknown>[]>;
let failOn: (table: string, rows: Record<string, unknown>[]) => string | null;

function freshTables() {
  return {
    profiles: [A, B].map((id) => ({
      user_id: id,
      display_name: '',
      sex: 'male',
      birth_year: 2005,
      height_cm: 175,
      activity_level: 'moderate',
      goal: 'cut',
      diet_type: 'veg',
      timezone: 'Asia/Kolkata',
      wake_time: '06:30:00',
      sleep_time: '23:00:00',
      gym_time: '18:00:00',
      gym_duration_min: 60,
      sleep_target_hours: 8,
      kcal_override: null,
      notify_channel: 'local',
    })),
    body_metrics: [
      { id: crypto.randomUUID(), user_id: A, weight_kg: 70, measured_at: '2026-12-01T00:00:00Z' },
    ],
    equipment: equipment.map((e) => ({ ...e })),
    exercises: exercises.map(({ equipment: _e, ...x }) => ({ ...x, user_id: null })),
    exercise_equipment: exercises.flatMap((x) =>
      x.equipment.map((eq) => ({ exercise_id: x.id, equipment_id: eq })),
    ),
  } as Record<string, Record<string, unknown>[]>;
}

const app = createApp({
  verifyToken: async (token) => {
    if (token === 'token-a') return { sub: A };
    if (token === 'token-b') return { sub: B };
    throw new Error('bad');
  },
  userDb: (token) => fakeSupabase(tables, token === 'token-a' ? A : B, (t, r) => failOn(t, r)),
  serviceDb: () => fakeSupabase(tables, A),
  ai: () => null,
  telegram: () => null,
});

const call = (method: string, path: string, body?: unknown, token = 'token-a') =>
  app.request(
    `/v1${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Origin: 'https://localhost',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );

beforeEach(() => {
  tables = freshTables();
  failOn = () => null;
});

describe('public + auth', () => {
  it('health without token', async () => {
    const r = await app.request('/v1/health', {}, env);
    expect(await r.json()).toEqual({ ok: true });
  });
  it('version', async () => {
    const r = await app.request('/v1/app/version', {}, env);
    expect(await r.json()).toMatchObject({ versionCode: 3, apkUrl: 'https://example.com/app.apk' });
  });
  it('rejects missing and bad tokens with error shape', async () => {
    const r = await app.request('/v1/me', {}, env);
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({
      error: { code: 'unauthorized', message: 'Missing bearer token' },
    });
    expect((await call('GET', '/me', undefined, 'nope')).status).toBe(401);
  });
  it('CORS allows only listed origins', async () => {
    const ok = await app.request('/v1/health', { headers: { Origin: 'https://localhost' } }, env);
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://localhost');
    const bad = await app.request('/v1/health', { headers: { Origin: 'https://evil.com' } }, env);
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
  });
  it('unknown route', async () => expect((await call('GET', '/nope')).status).toBe(404));
});

describe('me', () => {
  it('returns profile and code-computed targets', async () => {
    const r = await call('GET', '/me');
    const j = (await r.json()) as {
      profile: { wakeTime: string };
      targets: { kcal: number; proteinG: number };
    };
    expect(j.profile.wakeTime).toBe('06:30');
    expect(j.targets.proteinG).toBe(140);
    expect(j.targets.kcal).toBeGreaterThan(1600);
  });
  it('validates and updates, logging weight', async () => {
    expect((await call('PUT', '/me', { wakeTime: '7am' })).status).toBe(400);
    const r = await call('PUT', '/me', { wakeTime: '07:00', weightKg: 72, onboarded: true });
    expect(r.status).toBe(200);
    expect(tables.profiles!.find((p) => p.user_id === A)).toMatchObject({ wake_time: '07:00' });
    expect(tables.profiles!.find((p) => p.user_id === A)?.onboarded_at).toBeTruthy();
    expect(tables.body_metrics!.filter((b) => b.user_id === A)).toHaveLength(2);
  });
});

async function makeGym(token: string, equipmentIds: string[], name = 'My gym') {
  const r = await call('POST', '/gyms', { name, equipmentIds, isActive: true }, token);
  expect(r.status).toBe(201);
  return (await r.json()) as { id: string };
}

describe('gyms, exercises and plan', () => {
  it('two users have separate gyms; one active gym per user', async () => {
    const g1 = await makeGym('token-a', ['dumbbells', 'flat_bench']);
    const g2 = await makeGym('token-a', ['barbell'], 'Other');
    await makeGym('token-b', ['treadmill']);
    const listA = (await (await call('GET', '/gyms')).json()) as {
      id: string;
      isActive: boolean;
    }[];
    expect(listA).toHaveLength(2);
    expect(listA.find((g) => g.id === g1.id)?.isActive).toBe(false);
    expect(listA.find((g) => g.id === g2.id)?.isActive).toBe(true);
    const listB = (await (await call('GET', '/gyms', undefined, 'token-b')).json()) as unknown[];
    expect(listB).toHaveLength(1);
  });

  it('exercises are filtered by gym equipment', async () => {
    const g = await makeGym('token-a', ['dumbbells', 'flat_bench']);
    const list = (await (await call('GET', `/exercises?gymId=${g.id}&muscle=chest`)).json()) as {
      id: string;
    }[];
    const ids = list.map((e) => e.id);
    expect(ids).toContain('push_up');
    expect(ids).toContain('db_fly');
    expect(ids).not.toContain('barbell_bench_press');
  });

  it('custom exercise is private to its owner', async () => {
    const r = await call('POST', '/exercises', {
      name: 'Band pull-apart',
      kind: 'isolation',
      primaryMuscles: ['rear delts'],
    });
    expect(r.status).toBe(201);
    const a = (await (await call('GET', '/exercises?q=band')).json()) as unknown[];
    const b = (await (
      await call('GET', '/exercises?q=band', undefined, 'token-b')
    ).json()) as unknown[];
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(0);
  });

  it('plan: 7 days, apply starter, edit day, suggest', async () => {
    const g = await makeGym('token-a', [
      'dumbbells',
      'flat_bench',
      'adjustable_bench',
      'cable_crossover',
      'pullup_bar',
    ]);
    const plan = (await (await call('GET', `/plan?gymId=${g.id}`)).json()) as {
      id: string;
      isRestDay: boolean;
    }[];
    expect(plan).toHaveLength(7);
    expect(plan.every((d) => d.isRestDay)).toBe(true);

    const applied = (await (
      await call('POST', '/plan/apply-starter', { gymId: g.id, splitId: 'bro' })
    ).json()) as {
      id: string;
      name: string;
      isRestDay: boolean;
      exercises: { exerciseId: string }[];
    }[];
    expect(applied[0]!.name).toBe('Chest + triceps');
    expect(applied[0]!.exercises.length).toBeGreaterThanOrEqual(3);
    expect(applied[6]!.isRestDay).toBe(true);

    const mon = applied[0]!;
    const put = await call('PUT', `/plan/${mon.id}`, {
      name: 'Push',
      muscleGroups: ['chest'],
      isRestDay: false,
      exercises: [
        {
          id: crypto.randomUUID(),
          exerciseId: 'push_up',
          position: 0,
          sets: 3,
          repsMin: 10,
          repsMax: 15,
          restSec: 60,
          targetWeightKg: null,
        },
      ],
    });
    const saved = (await put.json()) as { name: string; exercises: unknown[] };
    expect(saved.name).toBe('Push');
    expect(saved.exercises).toHaveLength(1);

    const sug = (await (
      await call('POST', '/plan/suggest', { gymId: g.id, muscleGroups: ['back'] })
    ).json()) as { exerciseId: string }[];
    expect(sug[0]!.exerciseId).toBe('pull_up');
  });

  it('user B cannot edit user A template', async () => {
    const g = await makeGym('token-a', ['dumbbells']);
    const plan = (await (await call('GET', `/plan?gymId=${g.id}`)).json()) as { id: string }[];
    const r = await call(
      'PUT',
      `/plan/${plan[0]!.id}`,
      { name: 'x', muscleGroups: [], isRestDay: true, exercises: [] },
      'token-b',
    );
    expect(r.status).toBe(404);
  });
});

describe('sessions + sync', () => {
  it('session flow computes kcal and PRs in code', async () => {
    const id = crypto.randomUUID();
    const startedAt = '2026-12-19T12:00:00.000Z';
    tables.set_logs = [
      {
        id: crypto.randomUUID(),
        user_id: A,
        session_id: crypto.randomUUID(),
        exercise_id: 'push_up',
        set_no: 1,
        reps: 10,
        weight_kg: 0,
        logged_at: '2026-12-10T12:00:00Z',
      },
      {
        id: crypto.randomUUID(),
        user_id: A,
        session_id: crypto.randomUUID(),
        exercise_id: 'goblet_squat',
        set_no: 1,
        reps: 10,
        weight_kg: 20,
        logged_at: '2026-12-10T12:00:00Z',
      },
    ];
    expect(
      (await call('POST', '/sessions', { id, templateId: null, gymId: null, startedAt })).status,
    ).toBe(201);
    // idempotent
    expect(
      (await call('POST', '/sessions', { id, templateId: null, gymId: null, startedAt })).status,
    ).toBe(201);
    for (const [n, w] of [
      [1, 22],
      [2, 24],
    ] as const) {
      const r = await call('POST', `/sessions/${id}/sets`, {
        id: crypto.randomUUID(),
        exerciseId: 'goblet_squat',
        setNo: n,
        reps: 8,
        weightKg: w,
        loggedAt: `2026-12-19T12:0${n}:00.000Z`,
      });
      expect(r.status).toBe(201);
    }
    const done = (await (
      await call('PATCH', `/sessions/${id}`, {
        endedAt: '2026-12-19T13:00:00.000Z',
        status: 'done',
        activeMinutes: 60,
        metAvg: 5,
      })
    ).json()) as {
      kcalBurned: number;
      prs: { exerciseId: string; weightKg: number }[];
      volumeKg: number;
    };
    expect(done.kcalBurned).toBe(367.5);
    expect(done.prs).toEqual([{ exerciseId: 'goblet_squat', weightKg: 24, reps: 8 }]);
    expect(done.volumeKg).toBe(8 * 22 + 8 * 24);
  });

  it('last sets for an exercise', async () => {
    const s = crypto.randomUUID();
    tables.set_logs = [
      {
        id: '1',
        user_id: A,
        session_id: s,
        exercise_id: 'push_up',
        set_no: 2,
        reps: 9,
        weight_kg: 0,
        logged_at: '2026-12-10T12:02:00Z',
      },
      {
        id: '2',
        user_id: A,
        session_id: s,
        exercise_id: 'push_up',
        set_no: 1,
        reps: 12,
        weight_kg: 0,
        logged_at: '2026-12-10T12:01:00Z',
      },
    ];
    const j = (await (await call('GET', '/exercises/push_up/last')).json()) as {
      sets: { setNo: number; reps: number }[];
    };
    expect(j.sets.map((x) => x.reps)).toEqual([12, 9]);
  });

  it('sync applies in batches, forces user_id, rejects bad rows only', async () => {
    const sid = crypto.randomUUID();
    failOn = (t, rows) =>
      t === 'set_logs' && rows.some((r) => r.reps === 999) ? 'reps out of range' : null;
    const ops = [
      {
        opId: 'a',
        table: 'workout_sessions',
        op: 'upsert',
        row: { id: sid, started_at: '2026-12-19T10:00:00Z', status: 'active', user_id: B },
      },
      {
        opId: 'b',
        table: 'set_logs',
        op: 'upsert',
        row: {
          id: crypto.randomUUID(),
          session_id: sid,
          exercise_id: 'push_up',
          set_no: 1,
          reps: 10,
          weight_kg: 0,
          logged_at: '2026-12-19T10:01:00Z',
        },
      },
      {
        opId: 'c',
        table: 'set_logs',
        op: 'upsert',
        row: {
          id: crypto.randomUUID(),
          session_id: sid,
          exercise_id: 'push_up',
          set_no: 2,
          reps: 999,
          weight_kg: 0,
          logged_at: '2026-12-19T10:02:00Z',
        },
      },
      {
        opId: 'd',
        table: 'workout_sessions',
        op: 'upsert',
        row: { id: sid, status: 'done', ended_at: '2026-12-19T11:00:00Z' },
      },
    ];
    const r = (await (await call('POST', '/sync', { ops })).json()) as {
      applied: number;
      rejected: { opId: string }[];
    };
    expect(r.applied).toBe(3);
    expect(r.rejected.map((x) => x.opId)).toEqual(['c']);
    const session = tables.workout_sessions!.find((s) => s.id === sid)!;
    expect(session.user_id).toBe(A);
    expect(session.status).toBe('done');
    // replay is idempotent
    failOn = () => null;
    await call('POST', '/sync', { ops: ops.slice(0, 2) });
    expect(tables.set_logs!.filter((s) => s.session_id === sid)).toHaveLength(1);
  });

  it('sync rejects unknown tables', async () => {
    const r = await call('POST', '/sync', {
      ops: [{ table: 'profiles', op: 'upsert', row: { id: 'x' } }],
    });
    expect(r.status).toBe(400);
  });
});

describe('today', () => {
  it('returns today template and timeline', async () => {
    const g = await makeGym('token-a', ['dumbbells', 'flat_bench']);
    await call('POST', '/plan/apply-starter', { gymId: g.id, splitId: 'full_body_3' });
    const j = (await (await call('GET', '/today')).json()) as {
      template: { isoWeekday: number } | null;
      timeline: unknown[];
      isoWeekday: number;
      gymId: string;
    };
    expect(j.gymId).toBe(g.id);
    expect(j.template?.isoWeekday).toBe(j.isoWeekday);
    expect(j.timeline.length).toBeGreaterThan(0);
  });
});
