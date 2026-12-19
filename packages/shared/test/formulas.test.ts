import { describe, expect, it } from 'vitest';
import {
  age,
  bmr,
  circularMeanMinutes,
  displayKcal,
  extraSteps,
  metAverage,
  sessionKcal,
  sleepMetrics,
  targets,
  tdee,
  waterPerSlotMl,
  waterTargetMl,
} from '../src/index.ts';

describe('§11 test vectors', () => {
  it('BMR male', () =>
    expect(bmr({ sex: 'male', weightKg: 70, heightCm: 175, age: 21 })).toBe(1693.75));
  it('BMR female', () =>
    expect(bmr({ sex: 'female', weightKg: 60, heightCm: 162, age: 22 })).toBe(1341.5));
  it('BMR unspecified = average', () => {
    const p = { weightKg: 70, heightCm: 175, age: 21 };
    expect(bmr({ ...p, sex: 'unspecified' })).toBe(
      (bmr({ ...p, sex: 'male' }) + bmr({ ...p, sex: 'female' })) / 2,
    );
  });
  it('TDEE moderate', () => expect(tdee(1693.75, 'moderate')).toBeCloseTo(2625.3, 1));
  it('targets cut', () => {
    expect(targets({ tdee: 2625.3, bmr: 1693.75, goal: 'cut', weightKg: 70 })).toEqual({
      kcal: 2230,
      proteinG: 140,
      fatG: 62,
      carbsG: 278,
    });
  });
  it('targets bulk', () => {
    const t = targets({ tdee: 2625.3, bmr: 1693.75, goal: 'bulk', weightKg: 70 });
    expect(t.kcal).toBe(2890);
    expect(t.proteinG).toBe(126);
  });
  it('session kcal', () => {
    const k = sessionKcal({ metAvg: 5, weightKg: 70, minutes: 60 });
    expect(k).toBe(367.5);
    expect(displayKcal(k)).toBe(370);
  });
  it('water gym day', () => expect(waterTargetMl({ weightKg: 70, gymDay: true })).toBe(2950));
  it('water rest day', () => expect(waterTargetMl({ weightKg: 70, gymDay: false })).toBe(2450));
  it('extra steps capped', () => expect(extraSteps({ kcalOver: 300, weightKg: 70 })).toBe(5000));
  it('extra steps under threshold', () =>
    expect(extraSteps({ kcalOver: 100, weightKg: 70 })).toBe(0));
});

describe('guardrails and helpers', () => {
  it('cut never below BMR', () => {
    const t = targets({ tdee: 1500, bmr: 1450, goal: 'cut', weightKg: 50 });
    expect(t.kcal).toBeGreaterThanOrEqual(1450);
  });
  it('override is used but not below BMR', () => {
    expect(
      targets({ tdee: 2600, bmr: 1700, goal: 'maintain', weightKg: 70, override: 2400 }).kcal,
    ).toBe(2400);
    expect(
      targets({ tdee: 2600, bmr: 1700, goal: 'maintain', weightKg: 70, override: 1200 }).kcal,
    ).toBe(1700);
  });
  it('maintain = tdee', () =>
    expect(targets({ tdee: 2625.3, bmr: 1693.75, goal: 'maintain', weightKg: 70 }).kcal).toBe(
      2630,
    ));
  it('age', () => expect(age(2004, new Date('2026-12-19'))).toBe(22));
  it('extra steps uncapped', () => expect(extraSteps({ kcalOver: 160, weightKg: 70 })).toBe(4600));
  it('met average is time weighted', () => {
    expect(
      metAverage([
        { met: 6, minutes: 30 },
        { met: 3, minutes: 30 },
      ]),
    ).toBe(4.5);
    expect(metAverage([])).toBe(0);
  });
  it('water per slot', () => {
    expect(waterPerSlotMl(1500, 5)).toBe(300);
    expect(waterPerSlotMl(1000, 0)).toBe(0);
  });
});

describe('sleep', () => {
  it('circular mean across midnight', () => {
    expect(circularMeanMinutes([23 * 60 + 30, 30])).toBe(0);
    expect(circularMeanMinutes([22 * 60, 23 * 60])).toBe(22 * 60 + 30);
  });
  it('metrics', () => {
    const logs = [
      { start: new Date('2026-12-14T23:00:00Z'), end: new Date('2026-12-15T07:00:00Z') },
      { start: new Date('2026-12-16T00:00:00Z'), end: new Date('2026-12-16T06:00:00Z') },
    ];
    const m = sleepMetrics(logs, 'UTC');
    expect(m.avgHours).toBe(7);
    expect(m.avgBedtime).toBe('23:30');
    expect(m.avgWake).toBe('06:30');
    expect(m.wakeSdMinutes).toBe(30);
    expect(m.nightsUnder7).toBe(1);
  });
  it('empty', () => expect(sleepMetrics([]).avgBedtime).toBeNull());
});
