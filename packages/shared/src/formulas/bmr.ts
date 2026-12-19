import type { ActivityLevel, Sex } from '../types.ts';

export function age(birthYear: number, today: Date): number {
  return today.getFullYear() - birthYear;
}

/** Mifflin–St Jeor. Unspecified sex = average of male and female. */
export function bmr(p: { sex: Sex; weightKg: number; heightCm: number; age: number }): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  if (p.sex === 'male') return base + 5;
  if (p.sex === 'female') return base - 161;
  return base - 78;
}

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
};

export function tdee(bmrValue: number, level: ActivityLevel): number {
  return bmrValue * ACTIVITY_FACTORS[level];
}
