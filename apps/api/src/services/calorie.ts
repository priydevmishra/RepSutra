import type { SupabaseClient } from '@supabase/supabase-js';
import { age, bmr, targets, tdee, waterTargetMl, type Profile } from '@repsutra/shared';
import { check } from '../lib/errors.ts';

export async function latestWeight(db: SupabaseClient, userId: string): Promise<number | null> {
  const row = check(
    await db
      .from('body_metrics')
      .select('weight_kg')
      .eq('user_id', userId)
      .order('measured_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  return row ? Number((row as { weight_kg: number }).weight_kg) : null;
}

export interface FullTargets {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  bmr: number;
  tdee: number;
}

/** All numbers come from shared formulas. Returns null until body stats are known. */
export function computeTargets(
  p: Profile,
  weightKg: number | null,
  gymDay: boolean,
  today = new Date(),
): FullTargets | null {
  if (!weightKg || !p.heightCm || !p.birthYear) return null;
  const b = bmr({ sex: p.sex, weightKg, heightCm: p.heightCm, age: age(p.birthYear, today) });
  const t = tdee(b, p.activityLevel);
  const m = targets({ tdee: t, bmr: b, goal: p.goal, weightKg, override: p.kcalOverride });
  return {
    ...m,
    waterMl: waterTargetMl({ weightKg, gymDay }),
    bmr: Math.round(b),
    tdee: Math.round(t),
  };
}
