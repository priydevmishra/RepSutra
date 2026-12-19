/** 35 ml × kg (+500 on gym days), rounded to the nearest 50. */
export function waterTargetMl(p: { weightKg: number; gymDay: boolean }): number {
  const ml = 35 * p.weightKg + (p.gymDay ? 500 : 0);
  return Math.round(ml / 50) * 50;
}

/** Per-slot water amount = remaining ÷ remaining slots, rounded to 50 ml. */
export function waterPerSlotMl(remainingMl: number, remainingSlots: number): number {
  if (remainingSlots <= 0 || remainingMl <= 0) return 0;
  return Math.round(remainingMl / remainingSlots / 50) * 50;
}
