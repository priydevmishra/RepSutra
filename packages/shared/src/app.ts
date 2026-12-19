/** Change these two (and apps/web/capacitor.config.ts) before the first APK is shared. */
export const APP_NAME = 'RepSutra';
export const APP_ID = 'com.repsutra.app';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'legs',
  'glutes',
  'calves',
  'core',
  'cardio',
] as const;
export const BIG_GROUPS = ['chest', 'back', 'legs', 'shoulders'] as const;
export const SMALL_GROUPS = ['biceps', 'triceps', 'calves', 'core', 'glutes'] as const;
export const SYNC_BATCH_MAX = 100;
export const AI_TEXT_MAX = 500;
export const WEIGHT_STEP_KG = 2.5;
export const DUMBBELL_STEP_KG = 1;
