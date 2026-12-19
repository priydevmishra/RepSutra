import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '@repsutra/shared';
import { getDb } from '../src/lib/db.ts';
import { drain } from '../src/lib/sync.ts';
import { liveKcal, useWorkout } from '../src/features/workout/store.ts';

const ex = (id: string, met: number, equipment: string[]): Exercise => ({
  id,
  name: id,
  kind: 'compound',
  primaryMuscles: ['chest'],
  secondaryMuscles: [],
  met,
  mediaFrames: [],
  instructions: ['Do it'],
  priority: 10,
  equipment,
});

const template = [
  {
    id: 't1',
    exerciseId: 'bench',
    position: 0,
    sets: 2,
    repsMin: 8,
    repsMax: 10,
    restSec: 90,
    targetWeightKg: 40,
  },
  {
    id: 't2',
    exerciseId: 'fly',
    position: 1,
    sets: 1,
    repsMin: 10,
    repsMax: 12,
    restSec: 60,
    targetWeightKg: null,
  },
];
const exercises = [
  ex('bench', 5, ['barbell', 'flat_bench']),
  ex('fly', 3.5, ['dumbbells', 'flat_bench']),
];

beforeEach(async () => {
  const db = await getDb();
  await Promise.all([db.outbox.clear(), db.bests.clear(), db.last_sets.clear()]);
  useWorkout.setState({ active: null, summary: null });
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
});

const settle = () => new Promise((r) => setTimeout(r, 30));

describe('workout flow (offline)', () => {
  it('logs sets, rests, finishes and queues everything for sync', async () => {
    const t0 = Date.parse('2026-12-19T12:00:00Z');
    const w = useWorkout.getState();
    w.start({
      templateId: null,
      gymId: null,
      title: 'Chest',
      template,
      exercises,
      lastSets: { bench: [{ setNo: 1, reps: 9, weightKg: 42.5 }] },
      bodyWeightKg: 70,
      now: t0,
    });
    let a = useWorkout.getState().active!;
    expect(a.items.map((i) => i.exerciseId)).toEqual(['bench', 'fly']);
    expect(a.sets[0]![0]).toMatchObject({
      weightKg: 42.5,
      reps: 9,
      prev: { weightKg: 42.5, reps: 9 },
    });
    expect(a.sets[0]![1]).toMatchObject({ weightKg: 42.5 }); // falls back to last known set
    expect(a.items[1]!.weightStep).toBe(1); // dumbbells

    useWorkout.getState().updateSet(0, 0, { weightKg: 45 });
    useWorkout.getState().toggleSet(0, 0, t0 + 60_000);
    a = useWorkout.getState().active!;
    expect(a.sets[0]![0]!.done).toBe(true);
    expect(a.rest).toMatchObject({ total: 90, label: 'Set 2 of bench' });

    useWorkout.getState().skipRest();
    useWorkout.getState().toggleSet(0, 1, t0 + 5 * 60_000);
    useWorkout.getState().goTo(1, t0 + 30 * 60_000);
    useWorkout.getState().toggleSet(1, 0, t0 + 31 * 60_000);
    expect(useWorkout.getState().active!.rest).toBeNull(); // no rest after the very last set

    // 30 min at MET 5 then 30 min at MET 3.5, 70 kg → (4.25 × 3.5 × 70 / 200) × 60
    expect(liveKcal(useWorkout.getState().active!, t0 + 60 * 60_000)).toBeCloseTo(312.375, 3);

    const summary = await useWorkout.getState().finish(t0 + 60 * 60_000);
    expect(summary).toMatchObject({
      sets: 3,
      volumeKg: 45 * 9 + 42.5 * 9 + 0 * 12,
      kcal: 310,
      durationSec: 3600,
    });
    expect(useWorkout.getState().active).toBeNull();
    await settle();

    const ops = await (await getDb()).outbox.orderBy('createdAt').toArray();
    expect(ops.map((o) => `${o.table}:${o.row.status ?? o.row.set_no}`)).toEqual([
      'workout_sessions:active',
      'set_logs:1',
      'set_logs:2',
      'set_logs:1',
      'workout_sessions:done',
    ]);
    expect(ops.at(-1)!.row).toMatchObject({ kcal_burned: 312.4, active_minutes: 60 });
  });

  it('PR only when there is history', async () => {
    const db = await getDb();
    await db.bests.put({ exerciseId: 'bench', weightKg: 40 });
    const w = useWorkout.getState();
    w.start({
      templateId: null,
      gymId: null,
      title: 'Chest',
      template,
      exercises,
      lastSets: {},
      bodyWeightKg: 70,
    });
    useWorkout.getState().toggleSet(0, 0);
    useWorkout.getState().goTo(1);
    useWorkout.getState().updateSet(1, 0, { weightKg: 12 });
    useWorkout.getState().toggleSet(1, 0);
    const s = await useWorkout.getState().finish();
    expect(s!.prs.map((p) => p.exerciseId)).toEqual([]); // bench 40 = not above best; fly has no history
    useWorkout.getState().start({
      templateId: null,
      gymId: null,
      title: 'Chest',
      template,
      exercises,
      lastSets: {},
      bodyWeightKg: 70,
    });
    useWorkout.getState().updateSet(0, 0, { weightKg: 50 });
    useWorkout.getState().toggleSet(0, 0);
    const s2 = await useWorkout.getState().finish();
    expect(s2!.prs).toEqual([{ exerciseId: 'bench', weightKg: 50, reps: 10, name: 'bench' }]);
  });

  it('undoing a set queues a delete', async () => {
    useWorkout.getState().start({
      templateId: null,
      gymId: null,
      title: 'x',
      template,
      exercises,
      lastSets: {},
      bodyWeightKg: 70,
    });
    useWorkout.getState().toggleSet(0, 0);
    useWorkout.getState().toggleSet(0, 0);
    await settle();
    const ops = await (await getDb()).outbox.orderBy('createdAt').toArray();
    expect(ops.at(-1)).toMatchObject({ table: 'set_logs', op: 'delete' });
  });
});

describe('outbox drain', () => {
  it('sends in order, removes applied, keeps rejected, stops when offline', async () => {
    const db = await getDb();
    await db.outbox.bulkAdd(
      Array.from({ length: 150 }, (_, i) => ({
        opId: `op${i}`,
        table: 'water_logs' as const,
        op: 'upsert' as const,
        row: { id: `r${i}`, ml: 250 },
        createdAt: i,
        status: 'pending' as const,
      })),
    );
    const batches: string[][] = [];
    await drain(async (ops) => {
      batches.push(ops.map((o) => o.opId));
      return {
        applied: ops.length - 1,
        rejected: [{ opId: ops[0]!.opId, index: 0, reason: 'bad' }],
      };
    });
    expect(batches.map((b) => b.length)).toEqual([100, 50]);
    expect(batches[0]![0]).toBe('op0');
    expect(await db.outbox.where('status').equals('pending').count()).toBe(0);
    expect(
      (await db.outbox.where('status').equals('rejected').toArray()).map((o) => o.opId),
    ).toEqual(['op0', 'op100']);

    await db.outbox.add({
      opId: 'later',
      table: 'water_logs',
      op: 'upsert',
      row: { id: 'x' },
      createdAt: 999,
      status: 'pending',
    });
    const { OfflineError } = await import('../src/lib/api.ts');
    await drain(async () => {
      throw new OfflineError();
    });
    expect(await db.outbox.get('later')).toBeTruthy();
  });
});
