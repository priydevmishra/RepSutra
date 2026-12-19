import type { Goal } from '../types.ts';

const PROTEIN_PER_KG: Record<Goal, number> = { cut: 2.0, maintain: 1.6, bulk: 1.8 };

export interface Targets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
}

/**
 * Daily calorie and macro targets. The kcal target is rounded to the nearest 10 first,
 * macros are derived from the rounded target. Never below BMR.
 */
export function targets(p: {
  tdee: number;
  bmr: number;
  goal: Goal;
  weightKg: number;
  override?: number | null;
}): Targets {
  let raw: number;
  if (p.override != null && p.override > 0) raw = p.override;
  else if (p.goal === 'cut') raw = p.tdee - Math.min(0.15 * p.tdee, 500);
  else if (p.goal === 'bulk') raw = p.tdee * 1.1;
  else raw = p.tdee;

  let kcal = Math.round(raw / 10) * 10;
  if (kcal < p.bmr) kcal = Math.ceil(p.bmr / 10) * 10;

  const proteinG = Math.round(PROTEIN_PER_KG[p.goal] * p.weightKg);
  const fatG = Math.round((kcal * 0.25) / 9);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { kcal, proteinG, fatG, carbsG };
}
