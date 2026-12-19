import { describe, expect, it } from 'vitest';
import {
  dayBounds,
  isoWeekday,
  localClock,
  localDate,
  scaleItems,
  sumItems,
  weekStart,
  zonedTime,
  remaining,
} from '../src/index.ts';

describe('zone', () => {
  it('IST day bounds', () => {
    const b = dayBounds('Asia/Kolkata', '2026-12-20');
    expect(b.start.toISOString()).toBe('2026-12-19T18:30:00.000Z');
    expect(b.end.toISOString()).toBe('2026-12-20T18:30:00.000Z');
  });
  it('local date and clock', () => {
    const at = new Date('2026-12-19T20:00:00Z');
    expect(localDate('Asia/Kolkata', at)).toBe('2026-12-20');
    expect(localClock('Asia/Kolkata', at)).toBe('01:30');
  });
  it('DST zone', () => {
    expect(zonedTime('America/New_York', '2026-07-01', '09:00').toISOString()).toBe(
      '2026-07-01T13:00:00.000Z',
    );
    expect(zonedTime('America/New_York', '2026-12-01', '09:00').toISOString()).toBe(
      '2026-12-01T14:00:00.000Z',
    );
  });
  it('weekdays', () => {
    expect(isoWeekday('2026-12-20')).toBe(7);
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
  });
});

describe('nutrition', () => {
  const items = [
    {
      food: 'roti',
      quantity: 2,
      unit: 'piece',
      grams: 80,
      kcal: 240,
      protein_g: 7,
      carbs_g: 44,
      fat_g: 4,
    },
    {
      food: 'dal',
      quantity: 1,
      unit: 'katori',
      grams: 150,
      kcal: 180,
      protein_g: 9,
      carbs_g: 25,
      fat_g: 5,
    },
  ];
  it('sums by code', () =>
    expect(sumItems(items)).toEqual({ kcal: 420, proteinG: 16, carbsG: 69, fatG: 9 }));
  it('scales to target', () => {
    const s = scaleItems(items, 630);
    expect(sumItems(s).kcal).toBe(630);
    expect(s[0]!.quantity).toBe(3);
  });
  it('remaining never negative', () => {
    expect(
      remaining(
        { kcal: 2000, proteinG: 100, carbsG: 200, fatG: 60 },
        { kcal: 2100, proteinG: 50, carbsG: 100, fatG: 70 },
      ),
    ).toEqual({ kcal: 0, proteinG: 50, carbsG: 100, fatG: 0 });
  });
});
