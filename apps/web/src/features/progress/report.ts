import { addDaysYmd } from '@repsutra/shared';
import type { WeeklyReport } from '../../lib/queries.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */

const d = (ymd: string) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const reportRange = (weekStart: string) =>
  `${d(weekStart)} – ${d(addDaysYmd(weekStart, 6))}`;

const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const int = (v: number) => Math.round(v).toLocaleString('en-IN');
const L = (ml: number) => (Math.floor(ml / 100) / 10).toFixed(1);

/** Compact rows per section; every number comes straight from the stored stats. */
export function reportSections(s: Record<string, any>) {
  const t = s.training ?? {};
  const f = s.nutrition ?? {};
  const w = s.water ?? {};
  const sl = s.sleep ?? {};
  const b = s.body ?? {};
  const rows = (pairs: [string, string | null][]) =>
    pairs.filter((p): p is [string, string] => p[1] !== null);
  return [
    {
      title: 'Training',
      rows: rows([
        [
          'Workouts',
          `${t.workouts_done ?? 0}${t.workouts_planned ? ` / ${t.workouts_planned}` : ''}`,
        ],
        ['Burned', `${int(n(t.kcal_burned_total) ?? 0)} kcal (est.)`],
        ['Records', String((t.prs ?? []).length)],
        ['Streak', `${t.streak_weeks ?? 0} wk`],
      ]),
    },
    {
      title: 'Nutrition',
      rows: rows([
        [
          'Average',
          n(f.avg_kcal) !== null
            ? `${int(f.avg_kcal)}${f.target_kcal ? ` / ${int(f.target_kcal)}` : ''} kcal`
            : null,
        ],
        [
          'Protein',
          n(f.avg_protein_g) !== null
            ? `${int(f.avg_protein_g)}${f.target_protein_g ? ` / ${int(f.target_protein_g)}` : ''} g`
            : null,
        ],
        ['Within 10%', `${f.days_within_10pct ?? 0} of 7 days`],
        ['Days logged', String(f.days_logged ?? 0)],
      ]),
    },
    {
      title: 'Water',
      rows: rows([
        ['Average', `${L(n(w.avg_ml) ?? 0)}${w.target_ml ? ` / ${L(w.target_ml)}` : ''} L`],
        ['Target hit', `${w.days_hit ?? 0} of 7 days`],
      ]),
    },
    {
      title: 'Sleep',
      rows: rows([
        ['Average', n(sl.avg_hours) !== null ? `${sl.avg_hours} h` : null],
        ['Bedtime', sl.avg_bedtime ?? null],
        ['Wake', sl.avg_wake ?? null],
        ['Wake consistency', n(sl.wake_sd_min) !== null ? `± ${sl.wake_sd_min} min` : null],
        ['Nights under 7 h', `${sl.nights_under_7h ?? 0} of ${sl.nights_logged ?? 0}`],
      ]),
    },
    {
      title: 'Body',
      rows: rows([
        ['Weight (7-day avg)', n(b.weight_avg_7d) !== null ? `${b.weight_avg_7d} kg` : null],
        ['Change', n(b.delta_kg) !== null ? `${b.delta_kg > 0 ? '+' : ''}${b.delta_kg} kg` : null],
      ]),
    },
  ];
}

/** Plain-text version for the Share button. */
export function reportText(r: WeeklyReport, appName: string): string {
  const out = [`${appName} weekly report · ${reportRange(r.weekStart)}`];
  for (const s of reportSections(r.stats)) {
    if (!s.rows.length) continue;
    out.push('', s.title, ...s.rows.map(([k, v]) => `${k}: ${v}`));
  }
  if (r.aiSummary) {
    out.push('', 'Wins', ...r.aiSummary.wins.map((x) => `• ${x}`));
    out.push('', 'Focus', ...r.aiSummary.focus.map((x) => `• ${x}`));
  }
  return out.join('\n');
}
