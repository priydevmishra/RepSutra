import { QueryClient, useQuery } from '@tanstack/react-query';
import type {
  Equipment,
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
export interface Today {
  date: string;
  isoWeekday: number;
  gymId: string | null;
  template: WorkoutTemplate | null;
  exercises: Exercise[];
  sessions: WorkoutSession[];
  timeline: Slot[];
  targets: Targets | null;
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
