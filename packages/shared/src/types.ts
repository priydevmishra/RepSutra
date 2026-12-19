import type { MUSCLE_GROUPS } from './app.ts';

export type Sex = 'male' | 'female' | 'unspecified';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very';
export type Goal = 'cut' | 'maintain' | 'bulk';
export type DietType = 'veg' | 'egg' | 'nonveg';
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export type EquipmentCategory = 'machine' | 'free_weight' | 'bodyweight' | 'cardio';
export type ExerciseKind = 'compound' | 'isolation' | 'cardio' | 'core';

export interface Equipment {
  id: string;
  name: string;
  category: EquipmentCategory;
  primaryMuscles: string[];
  modelUrl: string | null;
  thumbnailUrl: string | null;
  sort: number;
}

export interface Exercise {
  id: string;
  userId?: string | null;
  name: string;
  kind: ExerciseKind;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  met: number;
  mediaFrames: string[];
  instructions: string[];
  priority: number;
  /** Equipment ids; ALL are required. Empty = always available. */
  equipment: string[];
}

export interface TemplateExercise {
  id: string;
  exerciseId: string;
  position: number;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
  targetWeightKg: number | null;
  /** Reps field holds seconds (e.g. plank). */
  isTimed?: boolean;
  /** Set when the exercise was auto-swapped on import. */
  swappedFrom?: string;
}

export interface WorkoutTemplate {
  id: string;
  gymId: string;
  isoWeekday: number;
  name: string;
  muscleGroups: string[];
  isRestDay: boolean;
  exercises: TemplateExercise[];
}

export interface Gym {
  id: string;
  name: string;
  isActive: boolean;
  equipmentIds: string[];
}

export interface Profile {
  userId: string;
  displayName: string;
  sex: Sex;
  birthYear: number | null;
  heightCm: number | null;
  activityLevel: ActivityLevel;
  goal: Goal;
  dietType: DietType;
  timezone: string;
  wakeTime: string;
  sleepTime: string;
  gymTime: string | null;
  gymDurationMin: number;
  sleepTargetHours: number;
  kcalOverride: number | null;
  notifyChannel: 'local' | 'telegram' | 'both';
  /** ISO weekday (7 = Sunday) and local time when the weekly report is built. */
  reportDay: number;
  reportTime: string;
}

export interface SetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNo: number;
  reps: number;
  weightKg: number;
  loggedAt: string;
}

export type SessionStatus = 'active' | 'done' | 'abandoned';

export interface WorkoutSession {
  id: string;
  gymId: string | null;
  templateId: string | null;
  startedAt: string;
  endedAt: string | null;
  activeMinutes: number | null;
  kcalBurned: number | null;
  status: SessionStatus;
}

export interface Split {
  id: string;
  name: string;
  /** index 0 = Monday. Empty array = rest. */
  days: string[][];
}

export interface Slot {
  kind: 'meal' | 'gym' | 'water';
  slot: string;
  time: string; // HH:mm
  kcalShare?: number;
  isPreWorkout?: boolean;
  isPostWorkout?: boolean;
  ml?: number;
}
