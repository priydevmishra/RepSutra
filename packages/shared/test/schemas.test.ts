import { describe, expect, it } from 'vitest';
import * as v from 'valibot';
import { ProfileUpdate, SetLogInput, SyncRequest, TemplateInput } from '../src/schemas/index.ts';

describe('schemas', () => {
  it('profile update accepts partial and rejects unknown keys', () => {
    expect(v.safeParse(ProfileUpdate, { wakeTime: '06:30' }).success).toBe(true);
    expect(v.safeParse(ProfileUpdate, { wakeTime: '6:30' }).success).toBe(false);
    expect(v.safeParse(ProfileUpdate, { isAdmin: true }).success).toBe(false);
  });
  it('set log bounds', () => {
    const ok = {
      id: crypto.randomUUID(),
      exerciseId: 'bench',
      setNo: 1,
      reps: 10,
      weightKg: 60,
      loggedAt: new Date().toISOString(),
    };
    expect(v.safeParse(SetLogInput, ok).success).toBe(true);
    expect(v.safeParse(SetLogInput, { ...ok, reps: 101 }).success).toBe(false);
  });
  it('template reps order', () => {
    const t = {
      name: 'A',
      muscleGroups: ['chest'],
      isRestDay: false,
      exercises: [
        {
          id: crypto.randomUUID(),
          exerciseId: 'b',
          position: 0,
          sets: 3,
          repsMin: 12,
          repsMax: 8,
          restSec: 90,
          targetWeightKg: null,
        },
      ],
    };
    expect(v.safeParse(TemplateInput, t).success).toBe(false);
  });
  it('sync max 100 and table allowlist', () => {
    const op = { table: 'set_logs', op: 'upsert', row: { id: 'x' } };
    expect(v.safeParse(SyncRequest, { ops: [op] }).success).toBe(true);
    expect(v.safeParse(SyncRequest, { ops: Array(101).fill(op) }).success).toBe(false);
    expect(v.safeParse(SyncRequest, { ops: [{ ...op, table: 'profiles' }] }).success).toBe(false);
  });
});
