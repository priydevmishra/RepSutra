import type { SupabaseClient } from '@supabase/supabase-js';
import { availableExercises, type Exercise } from '@repsutra/shared';
import { check } from '../lib/errors.ts';
import { toExercise } from './mappers.ts';

/** All exercises the caller can see (global + own), with their required equipment. */
export async function loadExercises(db: SupabaseClient): Promise<Exercise[]> {
  const [ex, links] = await Promise.all([
    db.from('exercises').select('*'),
    db.from('exercise_equipment').select('exercise_id, equipment_id'),
  ]);
  const map = new Map<string, string[]>();
  for (const l of check(links) ?? []) {
    const list = map.get(l.exercise_id) ?? [];
    list.push(l.equipment_id);
    map.set(l.exercise_id, list);
  }
  return (check(ex) ?? []).map((r) => toExercise(r, map.get(r.id) ?? []));
}

export async function gymEquipmentIds(db: SupabaseClient, gymId: string): Promise<string[]> {
  const rows = check(await db.from('gym_equipment').select('equipment_id').eq('gym_id', gymId));
  return (rows ?? []).map((r) => r.equipment_id as string);
}

/** Same rule as SQL `available_exercises(gym)`; done in code so it is unit-tested and needs one fewer call. */
export async function loadAvailable(
  db: SupabaseClient,
  gymId: string,
): Promise<{ all: Exercise[]; available: Exercise[] }> {
  const [all, equipment] = await Promise.all([loadExercises(db), gymEquipmentIds(db, gymId)]);
  return { all, available: availableExercises(all, equipment) };
}

export async function activeGymId(db: SupabaseClient, userId: string): Promise<string | null> {
  const row = check(
    await db.from('gyms').select('id').eq('user_id', userId).eq('is_active', true).maybeSingle(),
  );
  return (row as { id: string } | null)?.id ?? null;
}
