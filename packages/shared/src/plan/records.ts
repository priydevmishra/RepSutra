export interface SetLike {
  exerciseId: string;
  weightKg: number;
  reps: number;
}

export interface PR {
  exerciseId: string;
  weightKg: number;
  reps: number;
}

/** New heaviest-weight records (reps ≥ 1) compared with previous bests per exercise. */
export function findPRs(
  sets: readonly SetLike[],
  previousBest: Readonly<Record<string, number>>,
): PR[] {
  const best = new Map<string, SetLike>();
  for (const s of sets) {
    if (s.reps < 1 || s.weightKg <= 0) continue;
    const cur = best.get(s.exerciseId);
    if (!cur || s.weightKg > cur.weightKg || (s.weightKg === cur.weightKg && s.reps > cur.reps))
      best.set(s.exerciseId, s);
  }
  const prs: PR[] = [];
  for (const [exerciseId, s] of best) {
    const prev = previousBest[exerciseId];
    if (prev === undefined || s.weightKg > prev)
      prs.push({ exerciseId, weightKg: s.weightKg, reps: s.reps });
  }
  return prs;
}

export function volumeKg(sets: readonly SetLike[]): number {
  return sets.reduce((v, s) => v + s.weightKg * s.reps, 0);
}
