/** kcal = MET × 3.5 × kg ÷ 200 × minutes */
export function sessionKcal(p: { metAvg: number; weightKg: number; minutes: number }): number {
  return ((p.metAvg * 3.5 * p.weightKg) / 200) * p.minutes;
}

/** Time-weighted average MET of the exercises done. */
export function metAverage(segments: { met: number; minutes: number }[]): number {
  const total = segments.reduce((s, x) => s + x.minutes, 0);
  if (total <= 0) return segments.length ? segments[0]!.met : 0;
  return segments.reduce((s, x) => s + x.met * x.minutes, 0) / total;
}

/** Displayed kcal estimates are rounded to the nearest 10. */
export const displayKcal = (kcal: number): number => Math.round(kcal / 10) * 10;
