import { BIG_GROUPS } from '../app.ts';
import type { Exercise, Split, TemplateExercise, WorkoutTemplate } from '../types.ts';

/** Day-editor chip → muscles that count for it in `primary_muscles`. */
export const GROUP_MUSCLES: Record<string, string[]> = {
  chest: ['chest'],
  back: ['back'],
  shoulders: ['shoulders', 'rear delts'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  legs: ['legs', 'quads', 'hamstrings'],
  glutes: ['glutes'],
  calves: ['calves'],
  core: ['core'],
  cardio: ['cardio'],
};

const FULL_BODY = ['chest', 'back', 'legs', 'shoulders', 'core'];

export type SuggestedExercise = Omit<TemplateExercise, 'id'>;

const byPriority = (a: Exercise, b: Exercise) =>
  a.priority - b.priority || a.id.localeCompare(b.id);

function matches(ex: Exercise, group: string): boolean {
  const muscles = GROUP_MUSCLES[group] ?? [group];
  return ex.primaryMuscles.some((m) => muscles.includes(m));
}

export function defaultsFor(ex: Exercise): Omit<SuggestedExercise, 'exerciseId' | 'position'> {
  if (ex.kind === 'cardio')
    return { sets: 1, repsMin: 15, repsMax: 20, restSec: 60, targetWeightKg: null, isTimed: true };
  if (ex.id === 'plank')
    return { sets: 3, repsMin: 30, repsMax: 60, restSec: 60, targetWeightKg: null, isTimed: true };
  if (ex.kind === 'core')
    return { sets: 3, repsMin: 12, repsMax: 20, restSec: 60, targetWeightKg: null };
  if (ex.kind === 'compound')
    return { sets: 4, repsMin: 6, repsMax: 10, restSec: 120, targetWeightKg: null };
  return { sets: 3, repsMin: 10, repsMax: 15, restSec: 75, targetWeightKg: null };
}

/**
 * Suggest exercises for a day (§16.4). Groups are visited in order; the first pass picks one
 * exercise per group (a compound for big groups), the second adds an isolation for big groups,
 * so the cap trims second picks before dropping a group.
 */
export function suggestExercises(
  muscleGroups: readonly string[],
  available: readonly Exercise[],
): SuggestedExercise[] {
  const isFullBody = muscleGroups.includes('full body');
  const groups = isFullBody
    ? [...FULL_BODY, ...muscleGroups.filter((g) => g !== 'full body' && !FULL_BODY.includes(g))]
    : [...muscleGroups];
  const cap = isFullBody ? 7 : 6;
  const sorted = [...available].sort(byPriority);
  const picked: Exercise[] = [];
  const used = new Set<string>();

  const take = (ex: Exercise | undefined) => {
    if (!ex || used.has(ex.id) || picked.length >= cap) return;
    used.add(ex.id);
    picked.push(ex);
  };
  const candidates = (g: string) => sorted.filter((e) => matches(e, g) && !used.has(e.id));

  for (const g of groups) {
    const c = candidates(g);
    if (g === 'cardio') take(c.find((e) => e.kind === 'cardio'));
    else if ((BIG_GROUPS as readonly string[]).includes(g))
      take(c.find((e) => e.kind === 'compound') ?? c[0]);
    else take(c.find((e) => e.kind !== 'cardio'));
  }
  if (!isFullBody) {
    for (const g of groups) {
      if (!(BIG_GROUPS as readonly string[]).includes(g)) continue;
      const c = candidates(g);
      take(c.find((e) => e.kind === 'isolation') ?? c.find((e) => e.kind !== 'cardio'));
    }
  }

  // Keep cardio at the end of the day.
  const ordered = [
    ...picked.filter((e) => e.kind !== 'cardio'),
    ...picked.filter((e) => e.kind === 'cardio'),
  ];
  return ordered.map((ex, i) => ({ exerciseId: ex.id, position: i, ...defaultsFor(ex) }));
}

/** Alternatives with the same first primary muscle, by priority (§16.5). */
export function swapAlternatives(current: Exercise, available: readonly Exercise[]): Exercise[] {
  const muscle = current.primaryMuscles[0];
  return available
    .filter((e) => e.id !== current.id && e.primaryMuscles[0] === muscle)
    .sort(byPriority);
}

export function dayName(groups: readonly string[]): string {
  if (!groups.length) return 'Rest';
  return groups.map((g, i) => (i === 0 ? g[0]!.toUpperCase() + g.slice(1) : g)).join(' + ');
}

/** Build 7 templates (Mon..Sun) from a starter split, auto-filling exercises. */
export function applyStarter(
  split: Split,
  gymId: string,
  available: readonly Exercise[],
  newId: () => string,
): WorkoutTemplate[] {
  return split.days.map((groups, i) => {
    const isRestDay = groups.length === 0;
    return {
      id: newId(),
      gymId,
      isoWeekday: i + 1,
      name: dayName(groups),
      muscleGroups: [...groups],
      isRestDay,
      exercises: isRestDay
        ? []
        : suggestExercises(groups, available).map((s) => ({ ...s, id: newId() })),
    };
  });
}

/** Map imported template exercises to this gym; unavailable ones are swapped and flagged. */
export function remapToGym(
  items: readonly TemplateExercise[],
  catalog: ReadonlyMap<string, Exercise>,
  available: readonly Exercise[],
): { items: TemplateExercise[]; unresolved: string[] } {
  const availableIds = new Set(available.map((e) => e.id));
  const unresolved: string[] = [];
  const out: TemplateExercise[] = [];
  for (const it of items) {
    if (availableIds.has(it.exerciseId)) {
      out.push(it);
      continue;
    }
    const ex = catalog.get(it.exerciseId);
    const alt = ex
      ? swapAlternatives(ex, available).find((a) => !out.some((o) => o.exerciseId === a.id))
      : undefined;
    if (alt) out.push({ ...it, exerciseId: alt.id, swappedFrom: it.exerciseId });
    else unresolved.push(it.exerciseId);
  }
  return { items: out.map((x, i) => ({ ...x, position: i })), unresolved };
}
