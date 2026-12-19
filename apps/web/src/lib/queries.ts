import { QueryClient, useQuery } from '@tanstack/react-query';
import type {
  Equipment,
  FoodItem,
  Exercise,
  Gym,
  Profile,
  Slot,
  Split,
  WorkoutSession,
  WorkoutTemplate,
} from '@repsutra/shared';
import { api, OfflineError } from './api.ts';
import { cacheGet, cacheSet } from './db.ts';
import { onSynced } from './sync.ts';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 24 * 3_600_000,
      retry: (n, e) => !(e instanceof OfflineError) && n < 1,
      networkMode: 'always',
    },
    mutations: { networkMode: 'always' },
  },
});

// After the outbox reaches the server, refresh the daily views.
onSynced(() => {
  for (const k of ['today', 'meals', 'water', 'sleep', 'body'])
    void queryClient.invalidateQueries({ queryKey: [k] });
});

/** Network first; on failure fall back to the last cached copy in IndexedDB. */
export async function cachedFetch<T>(key: string, path: string): Promise<T> {
  try {
    const data = await api<T>(path);
    void cacheSet(key, data);
    return data;
  } catch (e) {
    const cached = await cacheGet<T>(key);
    if (cached !== undefined) return cached;
    throw e;
  }
}

export interface Targets {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  bmr: number;
  tdee: number;
}
export interface Me {
  profile: Profile & { onboarded: boolean };
  weightKg: number | null;
  targets: Targets | null;
}
export interface Totals {
  kcalIn: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  kcalBurned: number;
  sessionsDone: number;
}
export interface SleepLog {
  id: string;
  start: string;
  end: string | null;
  localDate: string | null;
  source: string;
}
export interface SleepState {
  open: SleepLog | null;
  lastNight: (SleepLog & { hours: number; wake: string }) | null;
}
export interface Meal {
  id: string;
  eatenAt: string;
  mealSlot: string;
  description: string;
  items: FoodItem[];
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: string;
}
export interface Favourite {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface Today {
  date: string;
  isoWeekday: number;
  gymId: string | null;
  template: WorkoutTemplate | null;
  exercises: Exercise[];
  sessions: WorkoutSession[];
  timeline: Slot[];
  targets: Targets | null;
  totals: Totals;
  sleep: SleepState;
  wake: string;
  /** Today's steps from Health Connect; null when not connected. */
  steps?: number | null;
}

export const keys = {
  me: ['me'] as const,
  today: ['today'] as const,
  equipment: ['equipment'] as const,
  gyms: ['gyms'] as const,
  plan: (gymId: string | null | undefined) => ['plan', gymId] as const,
  exercises: (gymId: string | null | undefined) => ['exercises', gymId] as const,
  allExercises: ['exercises', 'all'] as const,
  splits: ['splits'] as const,
};

export const useMe = (enabled = true) =>
  useQuery({ queryKey: keys.me, queryFn: () => cachedFetch<Me>('me', '/me'), enabled });
export const useToday = () =>
  useQuery({ queryKey: keys.today, queryFn: () => cachedFetch<Today>('today', '/today') });
export const useEquipment = () =>
  useQuery({
    queryKey: keys.equipment,
    queryFn: () => cachedFetch<Equipment[]>('equipment', '/equipment'),
    staleTime: 3_600_000,
  });
export const useGyms = () =>
  useQuery({ queryKey: keys.gyms, queryFn: () => cachedFetch<Gym[]>('gyms', '/gyms') });
export const usePlan = (gymId: string | null | undefined) =>
  useQuery({
    queryKey: keys.plan(gymId),
    queryFn: () => cachedFetch<WorkoutTemplate[]>(`plan:${gymId}`, `/plan?gymId=${gymId}`),
    enabled: !!gymId,
  });
export const useExercises = (gymId: string | null | undefined) =>
  useQuery({
    queryKey: keys.exercises(gymId),
    queryFn: () => cachedFetch<Exercise[]>(`exercises:${gymId}`, `/exercises?gymId=${gymId}`),
    enabled: !!gymId,
  });
export const useAllExercises = () =>
  useQuery({
    queryKey: keys.allExercises,
    queryFn: () => cachedFetch<Exercise[]>('exercises:all', '/exercises?all=1'),
  });
export const useSplits = () =>
  useQuery({
    queryKey: keys.splits,
    queryFn: () => cachedFetch<Split[]>('splits', '/plan/splits'),
    staleTime: Infinity,
  });

export const activeGym = (gyms: Gym[] | undefined) =>
  gyms?.find((g) => g.isActive) ?? gyms?.[0] ?? null;

export const useMeals = (date: string) =>
  useQuery({
    queryKey: ['meals', date],
    queryFn: () =>
      cachedFetch<{ date: string; meals: Meal[]; totals: Totals }>(
        `meals:${date}`,
        `/meals?date=${date}`,
      ),
  });
export const useRecentFoods = () =>
  useQuery({
    queryKey: ['meals', 'recent'],
    queryFn: () => cachedFetch<FoodItem[]>('recent', '/meals/recent'),
  });
export const useFavourites = () =>
  useQuery({
    queryKey: ['favourites'],
    queryFn: () => cachedFetch<Favourite[]>('favourites', '/favourites'),
  });
export const useSleep = (from: string, to: string) =>
  useQuery({
    queryKey: ['sleep', from, to],
    queryFn: () =>
      cachedFetch<{
        logs: SleepLog[];
        targetHours: number;
        metrics: {
          avgHours: number;
          avgBedtime: string | null;
          avgWake: string | null;
          wakeSdMinutes: number;
          nightsUnder7: number;
        };
      }>(`sleep:${from}:${to}`, `/sleep?from=${from}&to=${to}`),
  });
export const useBody = () =>
  useQuery({
    queryKey: ['body'],
    queryFn: () =>
      cachedFetch<{ id: string; weightKg: number; measuredAt: string }[]>(
        'body',
        `/body-metrics?from=${new Date(Date.now() - 90 * 86_400_000).toISOString()}`,
      ),
  });

// ── Phase 4: training, reports, Telegram ──

export interface Training {
  volume: { muscle: string; thisWeek: number; lastWeek: number }[];
  workoutsPerWeek: { weekStart: string; count: number }[];
  prs: { exerciseId: string; name: string; weightKg: number; reps: number; date: string }[];
}
export const useTraining = () =>
  useQuery({
    queryKey: ['training'],
    queryFn: () => cachedFetch<Training>('training', '/training?weeks=8'),
  });

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface WeeklyReport {
  weekStart: string;
  stats: Record<string, any>;
  aiSummary: { wins: string[]; focus: string[] } | null;
  createdAt: string;
}
export const useReports = () =>
  useQuery({
    queryKey: ['reports'],
    queryFn: () => cachedFetch<WeeklyReport[]>('reports', '/reports'),
  });

export interface TelegramStatus {
  available: boolean;
  linked: boolean;
  mutedUntil: string | null;
}
export const useTelegram = (enabled = true) =>
  useQuery({
    queryKey: ['telegram'],
    queryFn: () => api<TelegramStatus>('/telegram'),
    enabled,
  });
