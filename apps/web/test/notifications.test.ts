import { describe, expect, it } from 'vitest';
import type { WorkoutTemplate } from '@repsutra/shared';
import { planReminders, planWorkoutReminders } from '../src/lib/notifications.ts';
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

describe('all reminders (phase 2)', () => {
  const now = new Date('2026-12-19T00:30:00Z'); // Sat 06:00 IST
  const base = {
    plan,
    timezone: 'Asia/Kolkata',
    wakeTime: '06:30',
    sleepTime: '23:00',
    gymTime: '18:00',
    gymDurationMin: 60,
  };
  const today = {
    date: '2026-12-19',
    wake: '07:30',
    waterMl: 0,
    waterTargetMl: 2950,
    kcalIn: 1200,
    kcalTarget: 2230,
    kcalBurned: 300,
  };

  it('covers every type with today-specific text', () => {
    const list = planReminders({ ...base, today, now });
    const todays = list.filter((n) => n.at < new Date('2026-12-19T18:30:00Z'));
    const types = new Set(todays.map((n) => n.type));
    for (const t of [
      'morning_brief',
      'pre_meal',
      'workout',
      'post_meal',
      'meal',
      'water',
      'bedtime',
      'evening_summary',
    ])
      expect(types).toContain(t);
    const brief = todays.find((n) => n.type === 'morning_brief')!;
    expect(brief.at.toISOString()).toBe('2026-12-19T02:15:00.000Z'); // logged wake 07:30 + 15
    expect(brief.body).toBe('Chest + triceps today · Breakfast 08:15 · Water 2.9 L');
    expect(todays.find((n) => n.type === 'workout')!.title).toBe('Chest + triceps in 15 min');
    expect(todays.find((n) => n.type === 'pre_meal')!.body).toContain('≈450 kcal');
    expect(todays.find((n) => n.type === 'bedtime')).toMatchObject({ actionTypeId: 'BEDTIME' });
    expect(todays.find((n) => n.type === 'evening_summary')!.body).toBe(
      'Today: 1,200 / 2,230 kcal · 0.0 L water · 300 kcal burned',
    );
    // Sunday is a rest day: no workout or pre-workout meal.
    const sunday = list.filter(
      (n) => n.at >= new Date('2026-12-19T18:30:00Z') && n.at < new Date('2026-12-20T18:30:00Z'),
    );
    expect(sunday.some((n) => n.type === 'workout' || n.type === 'pre_meal')).toBe(false);
  });

  it('skips water reminders when on pace', () => {
    const behind = planReminders({ ...base, today, now }).filter(
      (n) => n.type === 'water' && n.at < new Date('2026-12-19T18:30:00Z'),
    );
    const ahead = planReminders({ ...base, today: { ...today, waterMl: 2900 }, now }).filter(
      (n) => n.type === 'water' && n.at < new Date('2026-12-19T18:30:00Z'),
    );
    expect(behind.length).toBeGreaterThan(ahead.length);
    expect(behind[0]!.title).toMatch(/^Drink \d+ ml$/);
  });

  it('no duplicates after 3 reschedules', () => {
    const runs = [0, 1, 2].map((k) =>
      planReminders({ ...base, today, now: new Date(now.getTime() + k * 1000) }),
    );
    const ids = runs.flat().map((n) => n.id);
    expect(new Set(ids).size).toBe(runs[0]!.length);
    expect(new Set(runs[0]!.map((n) => n.id)).size).toBe(runs[0]!.length);
  });
});

describe('reorder', () => {
  it('moves items', () => {
    expect(move([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(move([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(move([1, 2, 3], 1, 10)).toEqual([1, 3, 2]);
  });
});
