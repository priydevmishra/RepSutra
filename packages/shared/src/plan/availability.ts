import type { Exercise } from '../types.ts';

/** An exercise is available when ALL its equipment is in the gym. No equipment = always. */
export function isAvailable(
  ex: Pick<Exercise, 'equipment'>,
  gymEquipment: ReadonlySet<string>,
): boolean {
  return ex.equipment.every((e) => gymEquipment.has(e));
}

export function availableExercises<T extends Pick<Exercise, 'equipment'>>(
  all: readonly T[],
  gymEquipmentIds: Iterable<string>,
): T[] {
  const set = new Set(gymEquipmentIds);
  return all.filter((e) => isAvailable(e, set));
}
