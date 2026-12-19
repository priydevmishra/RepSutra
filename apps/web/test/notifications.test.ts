import { describe, expect, it } from 'vitest';
import type { WorkoutTemplate } from '@repsutra/shared';
import { planWorkoutReminders } from '../src/lib/notifications.ts';
import { move } from '../src/features/plan/DayEditor.tsx';

const day = (isoWeekday: number, rest = false): WorkoutTemplate => ({
  id: `t${isoWeekday}`,
  gymId: 'g',
  isoWeekday,
  name: rest ? 'Rest' : 'Chest + triceps',
  muscleGroups: rest ? [] : ['chest'],
  isRestDay: rest,
  exercises: rest
    ? []
    : [
        {
          id: 'e',
          exerciseId: 'push_up',
          position: 0,
          sets: 3,
          repsMin: 8,
          repsMax: 12,
          restSec: 60,
          targetWeightKg: null,
        },
      ],
});
const plan = [1, 2, 3, 4, 5, 6, 7].map((d) => day(d, d === 7));

describe('workout reminders', () => {
  // Saturday 19 Dec 2026, 10:00 IST
  const now = new Date('2026-12-19T04:30:00Z');

  it('schedules gym − 15 min in the user timezone, skipping rest days', () => {
    const list = planWorkoutReminders({ plan, gymTime: '18:00', timezone: 'Asia/Kolkata', now });
    expect(list).toHaveLength(6); // Sat..Fri minus Sunday
    expect(list[0]!.at.toISOString()).toBe('2026-12-19T12:15:00.000Z'); // 17:45 IST
    expect(list[0]!.title).toBe('Chest + triceps in 15 min');
    expect(list[1]!.body).toBe("Check today's plan");
    expect(list.some((n) => n.at.toISOString().startsWith('2026-12-20'))).toBe(false); // Sunday rest
  });

  it('ids are stable across reschedules (no duplicates)', () => {
    const a = planWorkoutReminders({ plan, gymTime: '18:00', timezone: 'Asia/Kolkata', now });
    const b = planWorkoutReminders({
      plan,
      gymTime: '18:00',
      timezone: 'Asia/Kolkata',
      now: new Date(now.getTime() + 60_000),
    });
    const c = planWorkoutReminders({
      plan,
      gymTime: '18:00',
      timezone: 'Asia/Kolkata',
      now: new Date(now.getTime() + 120_000),
    });
    expect(new Set([...a, ...b, ...c].map((n) => n.id)).size).toBe(a.length);
  });

  it('skips times already past and handles no gym time', () => {
    const late = new Date('2026-12-19T13:00:00Z'); // 18:30 IST
    expect(
      planWorkoutReminders({
        plan,
        gymTime: '18:00',
        timezone: 'Asia/Kolkata',
        now: late,
      })[0]!.at.toISOString(),
    ).toBe('2026-12-21T12:15:00.000Z');
    expect(planWorkoutReminders({ plan, gymTime: null, timezone: 'Asia/Kolkata', now })).toEqual(
      [],
    );
  });
});

describe('reorder', () => {
  it('moves items', () => {
    expect(move([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(move([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(move([1, 2, 3], 1, 10)).toEqual([1, 3, 2]);
  });
});
