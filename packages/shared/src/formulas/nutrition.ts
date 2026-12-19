export interface FoodItem {
  food: string;
  quantity: number;
  unit: string;
  grams?: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence?: number;
}

export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Totals are always recomputed by code from the items, never taken from the AI. */
export function sumItems(
  items: readonly Pick<FoodItem, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>[],
): Macros {
  const t = items.reduce(
    (a, i) => ({
      kcal: a.kcal + (i.kcal || 0),
      proteinG: a.proteinG + (i.protein_g || 0),
      carbsG: a.carbsG + (i.carbs_g || 0),
      fatG: a.fatG + (i.fat_g || 0),
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
  return { kcal: r1(t.kcal), proteinG: r1(t.proteinG), carbsG: r1(t.carbsG), fatG: r1(t.fatG) };
}

/** Scale every item so the total kcal hits `targetKcal` (used when an AI plan is off by > 10%). */
export function scaleItems<T extends FoodItem>(items: readonly T[], targetKcal: number): T[] {
  const total = sumItems(items).kcal;
  if (total <= 0) return [...items];
  const f = targetKcal / total;
  return items.map((i) => ({
    ...i,
    quantity: Math.round(i.quantity * f * 4) / 4 || i.quantity,
    grams: i.grams !== undefined ? Math.round(i.grams * f) : undefined,
    kcal: Math.round(i.kcal * f),
    protein_g: r1(i.protein_g * f),
    carbs_g: r1(i.carbs_g * f),
    fat_g: r1(i.fat_g * f),
  }));
}

export const withinPct = (value: number, target: number, pct: number) =>
  target > 0 && Math.abs(value - target) <= target * pct;

/** Remaining macros for the day (never negative). */
export function remaining(target: Macros, eaten: Macros): Macros {
  return {
    kcal: Math.max(0, Math.round(target.kcal - eaten.kcal)),
    proteinG: Math.max(0, Math.round(target.proteinG - eaten.proteinG)),
    carbsG: Math.max(0, Math.round(target.carbsG - eaten.carbsG)),
    fatG: Math.max(0, Math.round(target.fatG - eaten.fatG)),
  };
}
