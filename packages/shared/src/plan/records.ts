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

export interface DatedSet extends SetLike {
  /** Local date "YYYY-MM-DD". */
  date: string;
  muscle: string;
}

export interface TrainingSummary {
  /** kg × reps per primary muscle, this week vs last week. */
  volume: { muscle: string; thisWeek: number; lastWeek: number }[];
  /** Oldest first, one entry per week in the window. */
  workoutsPerWeek: { weekStart: string; count: number }[];
  /** Weight records set inside the window (beat everything before them), newest first. */
  prs: { exerciseId: string; weightKg: number; reps: number; date: string }[];
}

const addDays = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
};

/**
 * Progress › Training numbers (§7.8). `sets` covers the window plus earlier history used as
 * the PR baseline; `sessionDates` are local dates of finished sessions.
 */
export function trainingSummary(p: {
  sets: readonly DatedSet[];
  sessionDates: readonly string[];
  thisWeekStart: string;
  weeks: number;
}): TrainingSummary {
  const lastWeekStart = addDays(p.thisWeekStart, -7);
  const windowStart = addDays(p.thisWeekStart, -7 * (p.weeks - 1));
  const vol = new Map<string, { thisWeek: number; lastWeek: number }>();
  for (const s of p.sets) {
    const v = s.weightKg * s.reps;
    if (!v) continue;
    const row = vol.get(s.muscle) ?? { thisWeek: 0, lastWeek: 0 };
    if (s.date >= p.thisWeekStart) row.thisWeek += v;
    else if (s.date >= lastWeekStart) row.lastWeek += v;
    vol.set(s.muscle, row);
  }
  const volume = [...vol]
    .map(([muscle, x]) => ({
      muscle,
      thisWeek: Math.round(x.thisWeek),
      lastWeek: Math.round(x.lastWeek),
    }))
    .filter((x) => x.thisWeek || x.lastWeek)
    .sort((a, b) => b.thisWeek - a.thisWeek || b.lastWeek - a.lastWeek);

  const workoutsPerWeek = Array.from({ length: p.weeks }, (_, i) => {
    const ws = addDays(windowStart, i * 7);
    const we = addDays(ws, 7);
    return { weekStart: ws, count: p.sessionDates.filter((d) => d >= ws && d < we).length };
  });

  const sorted = [...p.sets].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const best = new Map<string, number>();
  const prs: TrainingSummary['prs'] = [];
  for (const s of sorted) {
    if (s.reps < 1 || s.weightKg <= 0) continue;
    const prev = best.get(s.exerciseId);
    if (prev !== undefined && s.weightKg > prev && s.date >= windowStart)
      prs.push({ exerciseId: s.exerciseId, weightKg: s.weightKg, reps: s.reps, date: s.date });
    if (prev === undefined || s.weightKg > prev) best.set(s.exerciseId, s.weightKg);
  }
  // Keep one (the heaviest) PR per exercise per day.
  const seen = new Set<string>();
  const unique = prs.reverse().filter((x) => {
    const k = `${x.exerciseId}|${x.date}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { volume, workoutsPerWeek, prs: unique.slice(0, 20) };
}
