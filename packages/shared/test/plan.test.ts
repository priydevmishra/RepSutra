import { describe, expect, it } from 'vitest';
import {
  applyStarter,
  availableExercises,
  findPRs,
  notificationId,
  remapToGym,
  shareCode,
  suggestExercises,
  swapAlternatives,
  volumeKg,
  type Exercise,
} from '../src/index.ts';

const ex = (
  id: string,
  kind: Exercise['kind'],
  muscle: string,
  equipment: string[],
  priority: number,
): Exercise => ({
  id,
  name: id,
  kind,
  primaryMuscles: [muscle],
  secondaryMuscles: [],
  met: 4,
  mediaFrames: [],
  instructions: [],
  priority,
  equipment,
});

const catalog: Exercise[] = [
  ex('bench', 'compound', 'chest', ['barbell', 'flat_bench'], 10),
  ex('pushup', 'compound', 'chest', [], 40),
  ex('fly', 'isolation', 'chest', ['dumbbells', 'flat_bench'], 50),
  ex('pecdeck', 'isolation', 'chest', ['pec_deck'], 45),
  ex('pulldown', 'compound', 'back', ['lat_pulldown'], 20),
  ex('row', 'compound', 'back', ['dumbbells', 'flat_bench'], 30),
  ex('pushdown', 'isolation', 'triceps', ['cable_crossover'], 20),
  ex('ohext', 'isolation', 'triceps', ['dumbbells'], 35),
  ex('squat', 'compound', 'legs', ['barbell', 'squat_rack'], 10),
  ex('legext', 'isolation', 'quads', ['leg_extension'], 40),
  ex('ohp', 'compound', 'shoulders', ['barbell'], 10),
  ex('lateral', 'isolation', 'shoulders', ['dumbbells'], 30),
  ex('curl', 'isolation', 'biceps', ['dumbbells'], 25),
  ex('plank', 'core', 'core', [], 20),
  ex('treadmill', 'cardio', 'cardio', ['treadmill'], 10),
];
const homeGym = ['dumbbells', 'flat_bench'];

describe('availability', () => {
  it('requires ALL equipment', () => {
    const ids = availableExercises(catalog, homeGym).map((e) => e.id);
    expect(ids).toContain('fly');
    expect(ids).toContain('pushup');
    expect(ids).not.toContain('bench');
    expect(ids).not.toContain('pecdeck');
  });
});

describe('suggestExercises', () => {
  const avail = availableExercises(catalog, [
    'barbell',
    'flat_bench',
    'dumbbells',
    'cable_crossover',
    'squat_rack',
    'treadmill',
    'leg_extension',
  ]);
  it('chest + triceps: compound + isolation for chest, one for triceps', () => {
    const s = suggestExercises(['chest', 'triceps'], avail);
    expect(s.map((x) => x.exerciseId)).toEqual(['bench', 'pushdown', 'fly']);
    expect(s[0]).toMatchObject({ sets: 4, repsMin: 6, repsMax: 10, restSec: 120 });
    expect(s[1]).toMatchObject({ sets: 3, repsMin: 10, repsMax: 15, restSec: 75 });
  });
  it('legs includes quads isolation', () => {
    expect(suggestExercises(['legs'], avail).map((x) => x.exerciseId)).toEqual(['squat', 'legext']);
  });
  it('caps at 6 and trims second picks first', () => {
    const s = suggestExercises(['chest', 'back', 'shoulders', 'biceps', 'triceps'], avail);
    expect(s).toHaveLength(6);
    expect(s.map((x) => x.exerciseId)).toEqual(['bench', 'row', 'ohp', 'curl', 'pushdown', 'fly']);
  });
  it('full body = 4 compounds + core', () => {
    const s = suggestExercises(['full body'], avail);
    expect(s.map((x) => x.exerciseId)).toEqual(['bench', 'row', 'squat', 'ohp', 'plank']);
    expect(s[4]).toMatchObject({ isTimed: true, repsMin: 30, repsMax: 60 });
  });
  it('cardio last and timed', () => {
    const s = suggestExercises(['cardio', 'biceps'], avail);
    expect(s.map((x) => x.exerciseId)).toEqual(['curl', 'treadmill']);
    expect(s[1]).toMatchObject({ sets: 1, repsMin: 15, repsMax: 20, isTimed: true });
  });
  it('no duplicates', () => {
    const s = suggestExercises(['chest', 'chest'], avail);
    expect(new Set(s.map((x) => x.exerciseId)).size).toBe(s.length);
  });
});

describe('swap + starter + remap', () => {
  const avail = availableExercises(catalog, homeGym);
  it('swap alternatives share first primary muscle', () => {
    expect(swapAlternatives(catalog[0]!, avail).map((e) => e.id)).toEqual(['pushup', 'fly']);
  });
  it('applyStarter builds 7 days', () => {
    let n = 0;
    const t = applyStarter(
      { id: 'x', name: 'x', days: [['chest'], [], [], [], [], [], []] },
      'g',
      avail,
      () => `id${n++}`,
    );
    expect(t).toHaveLength(7);
    expect(t[0]!.isoWeekday).toBe(1);
    expect(t[0]!.name).toBe('Chest');
    expect(t[1]!.isRestDay).toBe(true);
    expect(t[0]!.exercises.length).toBeGreaterThan(0);
  });
  it('remap swaps unavailable and flags', () => {
    const map = new Map(catalog.map((e) => [e.id, e]));
    const base = {
      position: 0,
      sets: 3,
      repsMin: 8,
      repsMax: 12,
      restSec: 90,
      targetWeightKg: null,
    };
    const r = remapToGym(
      [
        { id: 'a', exerciseId: 'bench', ...base },
        { id: 'b', exerciseId: 'treadmill', ...base },
      ],
      map,
      avail,
    );
    expect(r.items[0]).toMatchObject({ exerciseId: 'pushup', swappedFrom: 'bench' });
    expect(r.unresolved).toEqual(['treadmill']);
  });
});

describe('records and ids', () => {
  it('PRs and volume', () => {
    const sets = [
      { exerciseId: 'bench', weightKg: 60, reps: 8 },
      { exerciseId: 'bench', weightKg: 62.5, reps: 5 },
      { exerciseId: 'row', weightKg: 20, reps: 10 },
    ];
    expect(findPRs(sets, { bench: 60, row: 25 })).toEqual([
      { exerciseId: 'bench', weightKg: 62.5, reps: 5 },
    ]);
    expect(volumeKg(sets)).toBe(60 * 8 + 62.5 * 5 + 200);
  });
  it('notification ids are deterministic positive ints', () => {
    const a = notificationId('workout', '2026-12-20T17:45');
    expect(a).toBe(notificationId('workout', '2026-12-20T17:45'));
    expect(a).not.toBe(notificationId('workout', '2026-12-21T17:45'));
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThanOrEqual(0x7fffffff);
  });
  it('share code alphabet', () => {
    expect(shareCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
});
