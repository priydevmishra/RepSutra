import type {
  Equipment,
  Exercise,
  Gym,
  Profile,
  TemplateExercise,
  WorkoutSession,
  WorkoutTemplate,
} from '@repsutra/shared';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : null);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export const toProfile = (r: Row): Profile & { onboarded: boolean } => ({
  userId: r.user_id,
  displayName: r.display_name ?? '',
  sex: r.sex ?? 'unspecified',
  birthYear: r.birth_year ?? null,
  heightCm: num(r.height_cm),
  activityLevel: r.activity_level ?? 'moderate',
  goal: r.goal ?? 'maintain',
  dietType: r.diet_type ?? 'veg',
  timezone: r.timezone ?? 'Asia/Kolkata',
  wakeTime: hhmm(r.wake_time) ?? '06:30',
  sleepTime: hhmm(r.sleep_time) ?? '23:00',
  gymTime: hhmm(r.gym_time),
  gymDurationMin: r.gym_duration_min ?? 60,
  sleepTargetHours: Number(r.sleep_target_hours ?? 8),
  kcalOverride: r.kcal_override ?? null,
  notifyChannel: r.notify_channel ?? 'local',
  reportDay: r.report_day ?? 7,
  reportTime: hhmm(r.report_time) ?? '21:00',
  onboarded: !!r.onboarded_at,
});

const PROFILE_COLUMNS: Record<string, string> = {
  displayName: 'display_name',
  sex: 'sex',
  birthYear: 'birth_year',
  heightCm: 'height_cm',
  activityLevel: 'activity_level',
  goal: 'goal',
  dietType: 'diet_type',
  timezone: 'timezone',
  wakeTime: 'wake_time',
  sleepTime: 'sleep_time',
  gymTime: 'gym_time',
  gymDurationMin: 'gym_duration_min',
  sleepTargetHours: 'sleep_target_hours',
  kcalOverride: 'kcal_override',
  notifyChannel: 'notify_channel',
  reportDay: 'report_day',
  reportTime: 'report_time',
};

export function fromProfileUpdate(u: Row): Row {
  const out: Row = {};
  for (const [k, col] of Object.entries(PROFILE_COLUMNS)) if (k in u) out[col] = u[k];
  if (u.onboarded) out.onboarded_at = new Date().toISOString();
  return out;
}

export const toEquipment = (r: Row): Equipment => ({
  id: r.id,
  name: r.name,
  category: r.category,
  primaryMuscles: r.primary_muscles ?? [],
  modelUrl: r.model_url ?? null,
  thumbnailUrl: r.thumbnail_url ?? null,
  sort: r.sort ?? 0,
});

export const toExercise = (r: Row, equipment: string[]): Exercise => ({
  id: r.id,
  userId: r.user_id ?? null,
  name: r.name,
  kind: r.kind,
  primaryMuscles: r.primary_muscles ?? [],
  secondaryMuscles: r.secondary_muscles ?? [],
  met: Number(r.met),
  mediaFrames: r.media_frames ?? [],
  instructions: r.instructions ?? [],
  priority: r.priority ?? 50,
  equipment,
});

export const toTemplateExercise = (r: Row): TemplateExercise => ({
  id: r.id,
  exerciseId: r.exercise_id,
  position: r.position,
  sets: r.sets,
  repsMin: r.reps_min,
  repsMax: r.reps_max,
  restSec: r.rest_sec,
  targetWeightKg: num(r.target_weight_kg),
  ...(r.is_timed ? { isTimed: true } : {}),
  ...(r.swapped_from ? { swappedFrom: r.swapped_from } : {}),
});

export const fromTemplateExercise = (
  e: TemplateExercise,
  templateId: string,
  userId: string,
): Row => ({
  id: e.id,
  user_id: userId,
  template_id: templateId,
  exercise_id: e.exerciseId,
  position: e.position,
  sets: e.sets,
  reps_min: e.repsMin,
  reps_max: e.repsMax,
  rest_sec: e.restSec,
  target_weight_kg: e.targetWeightKg,
  is_timed: !!e.isTimed,
  swapped_from: e.swappedFrom ?? null,
});

export const toTemplate = (r: Row, exercises: Row[]): WorkoutTemplate => ({
  id: r.id,
  gymId: r.gym_id,
  isoWeekday: r.iso_weekday,
  name: r.name ?? '',
  muscleGroups: r.muscle_groups ?? [],
  isRestDay: !!r.is_rest_day,
  exercises: exercises
    .filter((e) => e.template_id === r.id)
    .map(toTemplateExercise)
    .sort((a, b) => a.position - b.position),
});

export const toGym = (r: Row, equipmentIds: string[]): Gym => ({
  id: r.id,
  name: r.name,
  isActive: !!r.is_active,
  equipmentIds,
});

export const toSession = (r: Row): WorkoutSession => ({
  id: r.id,
  gymId: r.gym_id ?? null,
  templateId: r.template_id ?? null,
  startedAt: r.started_at,
  endedAt: r.ended_at ?? null,
  activeMinutes: num(r.active_minutes),
  kcalBurned: num(r.kcal_burned),
  status: r.status,
});
