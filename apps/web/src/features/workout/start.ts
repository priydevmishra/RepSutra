import { useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import type { Exercise, WorkoutTemplate } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { getDb } from '../../lib/db.ts';
import { useWorkout } from './store.ts';

interface LastResponse {
  sessionId?: string;
  sets: { setNo: number; reps: number; weightKg: number }[];
}

/** Cache last session's sets for today's exercises so "previous" works offline. */
export async function prefetchLastSets(exerciseIds: string[]): Promise<void> {
  const db = await getDb();
  await Promise.all(
    exerciseIds.map(async (id) => {
      try {
        const r = await api<LastResponse>(`/exercises/${encodeURIComponent(id)}/last`);
        if (!r.sets.length) return;
        await db.last_sets.put({ exerciseId: id, sets: r.sets, at: Date.now() });
        const best = Math.max(...r.sets.map((s) => s.weightKg));
        const cur = await db.bests.get(id);
        if (!cur || cur.weightKg < best) await db.bests.put({ exerciseId: id, weightKg: best });
      } catch {
        /* offline: keep cached copy */
      }
    }),
  );
}

export function useStartWorkout() {
  const [, navigate] = useLocation();
  return useMutation({
    mutationFn: async (p: {
      template: WorkoutTemplate;
      exercises: Exercise[];
      gymId: string | null;
      bodyWeightKg: number | null;
    }) => {
      const ids = p.template.exercises.map((e) => e.exerciseId);
      const rows = await (await getDb()).last_sets.bulkGet(ids);
      const lastSets: Record<string, LastResponse['sets']> = {};
      rows.forEach((r) => {
        if (r) lastSets[r.exerciseId] = r.sets;
      });
      return useWorkout.getState().start({
        templateId: p.template.id,
        gymId: p.gymId,
        title: p.template.name,
        template: p.template.exercises,
        exercises: p.exercises,
        lastSets,
        bodyWeightKg: p.bodyWeightKg,
      });
    },
    onSuccess: (sessionId) => navigate(`/workout/${sessionId}`),
  });
}
