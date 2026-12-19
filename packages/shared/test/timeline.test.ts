import { describe, expect, it } from 'vitest';
import { dayTimeline, toMinutes } from '../src/index.ts';

const meals = (s: ReturnType<typeof dayTimeline>) => s.filter((x) => x.kind === 'meal');

describe('dayTimeline', () => {
  it('evening gym day', () => {
    const s = dayTimeline({ wake: '06:30', sleep: '23:00', gymTime: '18:00', gymMinutes: 60 });
    const m = meals(s);
    expect(m.map((x) => [x.slot, x.time])).toEqual([
      ['breakfast', '07:15'],
      ['lunch', '12:00'],
      ['pre_workout', '16:45'],
      ['post_workout', '19:45'],
    ]);
    expect(m.find((x) => x.isPreWorkout)?.kcalShare).toBe(0.2);
    expect(m.find((x) => x.isPostWorkout)?.kcalShare).toBe(0.3);
    expect(m.reduce((a, x) => a + (x.kcalShare ?? 0), 0)).toBeCloseTo(1, 2);
    expect(s.some((x) => x.kind === 'gym' && x.time === '18:00')).toBe(true);
    expect(s.some((x) => x.kind === 'water' && x.time === '16:00')).toBe(true);
  });

  it('rest day spreads 4 meals equally, last ≥ 2 h before sleep', () => {
    const m = meals(dayTimeline({ wake: '06:30', sleep: '23:00', gymMinutes: 60 }));
    expect(m).toHaveLength(4);
    expect(m[0]!.slot).toBe('breakfast');
    expect(m[3]!.slot).toBe('dinner');
    expect(toMinutes(m[3]!.time)).toBeLessThanOrEqual(toMinutes('21:00'));
    for (const x of m) expect(x.kcalShare).toBe(0.25);
    for (let i = 1; i < m.length; i++)
      expect(toMinutes(m[i]!.time) - toMinutes(m[i - 1]!.time)).toBeGreaterThanOrEqual(90);
  });

  it('morning gym merges breakfast into pre-workout', () => {
    const m = meals(
      dayTimeline({ wake: '05:30', sleep: '22:30', gymTime: '07:00', gymMinutes: 60 }),
    );
    expect(m[0]!.isPreWorkout).toBe(true);
    expect(m.find((x) => x.isPostWorkout)?.time).toBe('08:45');
    expect(m).toHaveLength(4);
  });

  it('water slots every 2 h from wake+30 to sleep−60', () => {
    const w = dayTimeline({ wake: '07:00', sleep: '23:00', gymMinutes: 60 }).filter(
      (x) => x.kind === 'water',
    );
    expect(w[0]!.time).toBe('07:30');
    expect(w.at(-1)!.time).toBe('21:30');
    expect(w).toHaveLength(8);
  });

  it('handles sleep after midnight', () => {
    const s = dayTimeline({ wake: '08:00', sleep: '01:00', gymMinutes: 60 });
    expect(meals(s).at(-1)!.time).toBe('23:00');
  });
});
