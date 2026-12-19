export const MAX_EXTRA_STEPS = 5000;

/** kcalOver / (0.0005 × kg), nearest 100, capped at 5000, 0 if kcalOver ≤ 150. */
export function extraSteps(p: { kcalOver: number; weightKg: number }): number {
  if (p.kcalOver <= 150 || p.weightKg <= 0) return 0;
  const raw = p.kcalOver / (0.0005 * p.weightKg);
  return Math.min(MAX_EXTRA_STEPS, Math.round(raw / 100) * 100);
}
