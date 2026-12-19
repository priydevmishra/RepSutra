import { describe, expect, it } from 'vitest';
import {
  dueReportWeek,
  nextLocalOccurrence,
  REMINDER_PREF,
  serverReminderTimes,
  trainingSummary,
} from '../src/index.ts';

describe('serverReminderTimes', () => {
  const times = serverReminderTimes({
    wakeTime: '06:30',
    sleepTime: '23:00',
    gymTime: '18:00',
    gymDurationMin: 60,
  });
  const at = (t: string) => times.filter((x) => x.type === t).map((x) => x.localTime);

  it('mirrors the local notification times (§12.2)', () => {
    expect(at('morning_brief')).toEqual(['06:45']);
    expect(at('pre_meal')).toEqual(['16:45']); // gym − 75 min
    expect(at('workout')).toEqual(['17:45']); // gym − 15 min
    expect(at('post_meal')).toEqual(['19:45']); // gym end + 45 min
    expect(at('bedtime')).toEqual(['22:30']);
    expect(at('evening_summary')).toEqual(['21:00']);
    expect(at('water').length).toBeGreaterThanOrEqual(6);
  });

  it('has no gym reminders without a gym time, and every type has a toggle', () => {
    const t = serverReminderTimes({
      wakeTime: '06:30',
      sleepTime: '23:00',
      gymTime: null,
      gymDurationMin: 60,
    });
    expect(t.some((x) => x.type === 'workout' || x.type === 'pre_meal')).toBe(false);
    for (const x of times) expect(REMINDER_PREF[x.type]).toBeTruthy();
  });
});

describe('nextLocalOccurrence', () => {
  it('returns later today or tomorrow in the user zone', () => {
    const now = new Date('2026-12-16T01:30:00Z'); // 07:00 IST
    expect(nextLocalOccurrence('Asia/Kolkata', '06:45', now).toISOString()).toBe(
      '2026-12-17T01:15:00.000Z',
    );
    expect(nextLocalOccurrence('Asia/Kolkata', '21:00', now).toISOString()).toBe(
      '2026-12-16T15:30:00.000Z',
    );
    // Strictly after: firing exactly now moves to tomorrow.
    expect(nextLocalOccurrence('Asia/Kolkata', '07:00', now).toISOString()).toBe(
      '2026-12-17T01:30:00.000Z',
    );
  });

  it('handles DST zones', () => {
    // London switches to BST on 2027-03-28.
    const at = nextLocalOccurrence('Europe/London', '08:00', new Date('2027-03-27T09:00:00Z'));
    expect(at.toISOString()).toBe('2027-03-28T07:00:00.000Z');
  });
});

describe('dueReportWeek', () => {
  it('is due from Sunday 21:00 local until the week ends', () => {
    const tz = 'Asia/Kolkata';
    expect(dueReportWeek(tz, 7, '21:00', new Date('2026-12-20T15:00:00Z'))).toBeNull(); // 20:30
    expect(dueReportWeek(tz, 7, '21:00', new Date('2026-12-20T15:30:00Z'))).toBe('2026-12-14');
    expect(dueReportWeek(tz, 7, '21:00', new Date('2026-12-21T00:30:00Z'))).toBeNull(); // Mon 06:00
    expect(dueReportWeek(tz, 1, '09:00', new Date('2026-12-21T04:00:00Z'))).toBe('2026-12-21');
  });
});

describe('trainingSummary', () => {
  it('splits volume by week, counts workouts and finds PRs inside the window', () => {
    const s = trainingSummary({
      thisWeekStart: '2026-12-14',
      weeks: 3,
      sessionDates: ['2026-12-02', '2026-12-08', '2026-12-15', '2026-12-17'],
      sets: [
        { exerciseId: 'bench', muscle: 'chest', reps: 8, weightKg: 60, date: '2026-11-20' },
        { exerciseId: 'bench', muscle: 'chest', reps: 8, weightKg: 60, date: '2026-12-08' },
        { exerciseId: 'bench', muscle: 'chest', reps: 6, weightKg: 65, date: '2026-12-15' },
        { exerciseId: 'bench', muscle: 'chest', reps: 5, weightKg: 67.5, date: '2026-12-15' },
        { exerciseId: 'row', muscle: 'back', reps: 10, weightKg: 40, date: '2026-12-17' },
      ],
    });
    expect(s.volume).toEqual([
      { muscle: 'chest', thisWeek: 728, lastWeek: 480 },
      { muscle: 'back', thisWeek: 400, lastWeek: 0 },
    ]);
    expect(s.workoutsPerWeek).toEqual([
      { weekStart: '2026-11-30', count: 1 },
      { weekStart: '2026-12-07', count: 1 },
      { weekStart: '2026-12-14', count: 2 },
    ]);
    // First-ever sets are not PRs; one PR per exercise per day (the heaviest).
    expect(s.prs).toEqual([{ exerciseId: 'bench', weightKg: 67.5, reps: 5, date: '2026-12-15' }]);
  });
});
