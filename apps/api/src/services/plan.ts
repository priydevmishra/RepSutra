import type { SupabaseClient } from '@supabase/supabase-js';
import type { WorkoutTemplate } from '@repsutra/shared';
import { check } from '../lib/errors.ts';
import { fromTemplateExercise, toTemplate } from './mappers.ts';

/** Load the 7 templates for a gym, creating rest days for missing weekdays. */
export async function loadPlan(
  db: SupabaseClient,
  userId: string,
  gymId: string,
): Promise<WorkoutTemplate[]> {
  let rows = check(await db.from('workout_templates').select('*').eq('gym_id', gymId)) ?? [];
  const have = new Set(rows.map((r) => r.iso_weekday as number));
  const missing = [1, 2, 3, 4, 5, 6, 7].filter((d) => !have.has(d));
  if (missing.length) {
    const created = check(
      await db
        .from('workout_templates')
        .insert(
          missing.map((d) => ({
            user_id: userId,
            gym_id: gymId,
            iso_weekday: d,
            name: 'Rest',
            is_rest_day: true,
          })),
        )
        .select('*'),
    );
    rows = [...rows, ...(created ?? [])];
  }
  const ids = rows.map((r) => r.id as string);
  const ex = ids.length
    ? (check(await db.from('template_exercises').select('*').in('template_id', ids)) ?? [])
    : [];
  return rows.map((r) => toTemplate(r, ex)).sort((a, b) => a.isoWeekday - b.isoWeekday);
}

/** Replace a template's fields and exercise list. */
export async function saveTemplate(
  db: SupabaseClient,
  userId: string,
  templateId: string,
  t: Pick<WorkoutTemplate, 'name' | 'muscleGroups' | 'isRestDay' | 'exercises'>,
): Promise<void> {
  check(
    await db
      .from('workout_templates')
      .update({ name: t.name, muscle_groups: t.muscleGroups, is_rest_day: t.isRestDay })
      .eq('id', templateId),
  );
  check(await db.from('template_exercises').delete().eq('template_id', templateId));
  const items = t.isRestDay ? [] : t.exercises;
  if (items.length) {
    check(
      await db
        .from('template_exercises')
        .insert(
          items.map((e, i) => fromTemplateExercise({ ...e, position: i }, templateId, userId)),
        ),
    );
  }
}
