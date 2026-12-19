import { describe, expect, it } from 'vitest';
import { reportRange, reportSections, reportText } from '../src/features/progress/report.ts';

const stats = {
  training: {
    workouts_done: 3,
    workouts_planned: 4,
    kcal_burned_total: 900,
    prs: [{}],
    streak_weeks: 2,
  },
  nutrition: {
    avg_kcal: 2050,
    target_kcal: 2230,
    avg_protein_g: 120,
    target_protein_g: 140,
    days_within_10pct: 4,
    days_logged: 6,
  },
  water: { avg_ml: 2650, target_ml: 2950, days_hit: 3 },
  sleep: {
    avg_hours: 7.1,
    avg_bedtime: '23:40',
    avg_wake: '06:50',
    wake_sd_min: 18,
    nights_under_7h: 2,
    nights_logged: 6,
    target_hours: 8,
  },
  body: { weight_avg_7d: 71.2, weight_avg_prev_7d: 71.6, delta_kg: -0.4 },
};

describe('weekly report view', () => {
  it('formats the week range', () => {
    expect(reportRange('2026-12-14')).toBe('14 Dec – 20 Dec');
  });

  it('shows only numbers from the stats, with units', () => {
    const s = reportSections(stats);
    const get = (sec: string, k: string) =>
      s.find((x) => x.title === sec)!.rows.find((r) => r[0] === k)![1];
    expect(get('Training', 'Workouts')).toBe('3 / 4');
    expect(get('Nutrition', 'Average')).toBe('2,050 / 2,230 kcal');
    expect(get('Water', 'Average')).toBe('2.6 / 2.9 L');
    expect(get('Sleep', 'Wake consistency')).toBe('± 18 min');
    expect(get('Body', 'Change')).toBe('-0.4 kg');
  });

  it('drops rows without data instead of showing blanks', () => {
    const s = reportSections({ training: { workouts_done: 0 }, sleep: {}, body: {} });
    expect(s.find((x) => x.title === 'Body')!.rows).toEqual([]);
    expect(s.find((x) => x.title === 'Sleep')!.rows.map((r) => r[0])).toEqual(['Nights under 7 h']);
  });

  it('builds share text with AI wins and focus', () => {
    const t = reportText(
      {
        weekStart: '2026-12-14',
        stats,
        aiSummary: { wins: ['3 workouts'], focus: ['Sleep earlier'] },
        createdAt: '',
      },
      'RepSutra',
    );
    expect(t.split('\n')[0]).toBe('RepSutra weekly report · 14 Dec – 20 Dec');
    expect(t).toContain('• 3 workouts');
    expect(t).toContain('Focus\n• Sleep earlier');
    expect(t).not.toContain('!');
  });
});
