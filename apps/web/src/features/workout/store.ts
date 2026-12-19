import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DUMBBELL_STEP_KG,
  WEIGHT_STEP_KG,
  displayKcal,
  findPRs,
  metAverage,
  sessionKcal,
  volumeKg,
  type Exercise,
  type PR,
  type TemplateExercise,
} from '@repsutra/shared';
import { getDb } from '../../lib/db.ts';
import { uuid } from '../../lib/ids.ts';
import { haptic } from '../../lib/native.ts';
import { cancelRestEnd, scheduleRestEnd } from '../../lib/notifications.ts';
import { enqueue } from '../../lib/sync.ts';

export interface PlayerItem {
  exerciseId: string;
  name: string;
  kind: Exercise['kind'];
  primaryMuscles: string[];
  instructions: string[];
  mediaFrames: string[];
  met: number;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
  isTimed: boolean;
  weightStep: number;
  usesWeight: boolean;
}

export interface PlayerSet {
  id: string;
  setNo: number;
  weightKg: number;
  reps: number;
  done: boolean;
  prev?: { weightKg: number; reps: number };
}

export interface Segment {
  exerciseId: string;
  met: number;
  start: number;
  end?: number;
}

export interface ActiveWorkout {
  sessionId: string;
  templateId: string | null;
  gymId: string | null;
  title: string;
  startedAt: number;
  bodyWeightKg: number;
  items: PlayerItem[];
  sets: PlayerSet[][];
  index: number;
  segments: Segment[];
  rest: { endsAt: number; total: number; label: string } | null;
}

export interface WorkoutSummary {
  sessionId: string;
  title: string;
  durationSec: number;
  sets: number;
  volumeKg: number;
  kcal: number;
  prs: (PR & { name: string })[];
  finishedAt: number;
}

interface State {
  active: ActiveWorkout | null;
  summary: WorkoutSummary | null;
  start(p: {
    templateId: string | null;
    gymId: string | null;
    title: string;
    template: TemplateExercise[];
    exercises: Exercise[];
    lastSets: Record<string, { setNo: number; reps: number; weightKg: number }[]>;
    bodyWeightKg: number | null;
    now?: number;
  }): string;
  updateSet(i: number, j: number, patch: Partial<Pick<PlayerSet, 'weightKg' | 'reps'>>): void;
  toggleSet(i: number, j: number, now?: number): void;
  addSet(i: number): void;
  goTo(i: number, now?: number): void;
  swap(i: number, ex: Exercise): void;
  adjustRest(deltaSec: number): void;
  skipRest(): void;
  finish(now?: number): Promise<WorkoutSummary | null>;
  abandon(now?: number): void;
  clearSummary(): void;
}

const DUMBBELL_LIKE = new Set(['dumbbells', 'kettlebell']);

export function toItem(
  t: Pick<TemplateExercise, 'sets' | 'repsMin' | 'repsMax' | 'restSec' | 'isTimed'>,
  ex: Exercise,
): PlayerItem {
  const usesWeight =
    ex.equipment.length > 0 &&
    ex.kind !== 'cardio' &&
    !['pullup_bar', 'dip_station'].includes(ex.equipment[0]!);
  return {
    exerciseId: ex.id,
    name: ex.name,
    kind: ex.kind,
    primaryMuscles: ex.primaryMuscles,
    instructions: ex.instructions.slice(0, 5),
    mediaFrames: ex.mediaFrames,
    met: ex.met,
    sets: t.sets,
    repsMin: t.repsMin,
    repsMax: t.repsMax,
    restSec: t.restSec,
    isTimed: !!t.isTimed,
    weightStep: ex.equipment.some((e) => DUMBBELL_LIKE.has(e)) ? DUMBBELL_STEP_KG : WEIGHT_STEP_KG,
    usesWeight,
  };
}

function initialSets(
  item: PlayerItem,
  last: { setNo: number; reps: number; weightKg: number }[] = [],
  targetWeight: number | null = null,
): PlayerSet[] {
  return Array.from({ length: item.sets }, (_, k) => {
    const prev = last[k] ?? last[last.length - 1];
    return {
      id: uuid(),
      setNo: k + 1,
      weightKg: prev?.weightKg ?? targetWeight ?? 0,
      reps: prev?.reps ?? item.repsMax,
      done: false,
      ...(last[k] ? { prev: { weightKg: last[k]!.weightKg, reps: last[k]!.reps } } : {}),
    };
  });
}

/** Live estimate: time-weighted MET of the exercises visited × elapsed minutes. */
export function liveKcal(a: ActiveWorkout, now = Date.now()): number {
  const minutes = (now - a.startedAt) / 60_000;
  const met = metAverage(
    a.segments.map((s) => ({ met: s.met, minutes: ((s.end ?? now) - s.start) / 60_000 })),
  );
  return sessionKcal({ metAvg: met || 3.5, weightKg: a.bodyWeightKg, minutes });
}

function closeSegment(a: ActiveWorkout, now: number): Segment[] {
  return a.segments.map((s, k) =>
    k === a.segments.length - 1 && s.end === undefined ? { ...s, end: now } : s,
  );
}

const setRow = (a: ActiveWorkout, item: PlayerItem, s: PlayerSet, now: number) => ({
  id: s.id,
  session_id: a.sessionId,
  exercise_id: item.exerciseId,
  set_no: s.setNo,
  reps: s.reps,
  weight_kg: s.weightKg,
  logged_at: new Date(now).toISOString(),
});

export const useWorkout = create<State>()(
  persist(
    (set, get) => ({
      active: null,
      summary: null,

      start(p) {
        const now = p.now ?? Date.now();
        const byId = new Map(p.exercises.map((e) => [e.id, e]));
        const rows = [...p.template]
          .sort((a, b) => a.position - b.position)
          .filter((t) => byId.has(t.exerciseId));
        const items = rows.map((t) => toItem(t, byId.get(t.exerciseId)!));
        const sessionId = uuid();
        const active: ActiveWorkout = {
          sessionId,
          templateId: p.templateId,
          gymId: p.gymId,
          title: p.title,
          startedAt: now,
          bodyWeightKg: p.bodyWeightKg ?? 70,
          items,
          sets: items.map((it, k) =>
            initialSets(it, p.lastSets[it.exerciseId], rows[k]!.targetWeightKg),
          ),
          index: 0,
          segments: items.length
            ? [{ exerciseId: items[0]!.exerciseId, met: items[0]!.met, start: now }]
            : [],
          rest: null,
        };
        set({ active, summary: null });
        void enqueue('workout_sessions', 'upsert', {
          id: sessionId,
          gym_id: p.gymId,
          template_id: p.templateId,
          started_at: new Date(now).toISOString(),
          status: 'active',
        });
        return sessionId;
      },

      updateSet(i, j, patch) {
        const a = get().active;
        if (!a) return;
        const sets = a.sets.map((row, k) =>
          k === i ? row.map((s, l) => (l === j ? { ...s, ...patch } : s)) : row,
        );
        set({ active: { ...a, sets } });
        const s = sets[i]![j]!;
        if (s.done) void enqueue('set_logs', 'upsert', setRow(a, a.items[i]!, s, Date.now()));
      },

      toggleSet(i, j, now = Date.now()) {
        const a = get().active;
        if (!a) return;
        const item = a.items[i]!;
        const cur = a.sets[i]![j]!;
        const next = { ...cur, done: !cur.done };
        const sets = a.sets.map((row, k) =>
          k === i ? row.map((s, l) => (l === j ? next : s)) : row,
        );
        let rest: ActiveWorkout['rest'] = next.done ? null : a.rest;
        if (next.done) {
          void haptic();
          void enqueue('set_logs', 'upsert', setRow(a, item, next, now));
          const isLast = i === a.items.length - 1 && sets[i]!.every((s) => s.done);
          if (item.restSec > 0 && !isLast) {
            const nextSet = sets[i]!.findIndex((s) => !s.done);
            const label =
              nextSet >= 0
                ? `Set ${nextSet + 1} of ${item.name.toLowerCase()}`
                : `Next: ${a.items[i + 1]?.name ?? ''}`;
            rest = { endsAt: now + item.restSec * 1000, total: item.restSec, label };
            void scheduleRestEnd(a.sessionId, new Date(rest.endsAt), label);
          }
        } else {
          void enqueue('set_logs', 'delete', { id: cur.id });
        }
        set({ active: { ...a, sets, rest } });
      },

      addSet(i) {
        const a = get().active;
        if (!a) return;
        const row = a.sets[i]!;
        const last = row[row.length - 1];
        const s: PlayerSet = {
          id: uuid(),
          setNo: row.length + 1,
          weightKg: last?.weightKg ?? 0,
          reps: last?.reps ?? a.items[i]!.repsMax,
          done: false,
        };
        set({ active: { ...a, sets: a.sets.map((r, k) => (k === i ? [...r, s] : r)) } });
      },

      goTo(i, now = Date.now()) {
        const a = get().active;
        if (!a || i < 0 || i >= a.items.length || i === a.index) return;
        const item = a.items[i]!;
        set({
          active: {
            ...a,
            index: i,
            segments: [
              ...closeSegment(a, now),
              { exerciseId: item.exerciseId, met: item.met, start: now },
            ],
          },
        });
      },

      swap(i, ex) {
        const a = get().active;
        if (!a) return;
        const old = a.items[i]!;
        const item = toItem(old, ex);
        const keep = a.sets[i]!.filter((s) => s.done);
        const fresh = initialSets(item)
          .slice(keep.length)
          .map((s, k) => ({ ...s, setNo: keep.length + k + 1 }));
        const items = a.items.map((it, k) => (k === i ? item : it));
        const segments =
          i === a.index
            ? [
                ...closeSegment(a, Date.now()),
                { exerciseId: ex.id, met: ex.met, start: Date.now() },
              ]
            : a.segments;
        set({
          active: {
            ...a,
            items,
            sets: a.sets.map((r, k) => (k === i ? [...keep, ...fresh] : r)),
            segments,
          },
        });
      },

      adjustRest(deltaSec) {
        const a = get().active;
        if (!a?.rest) return;
        const endsAt = Math.max(Date.now(), a.rest.endsAt + deltaSec * 1000);
        set({ active: { ...a, rest: { ...a.rest, endsAt } } });
        void scheduleRestEnd(a.sessionId, new Date(endsAt), a.rest.label);
      },

      skipRest() {
        const a = get().active;
        if (!a) return;
        set({ active: { ...a, rest: null } });
        void cancelRestEnd(a.sessionId);
      },

      async finish(now = Date.now()) {
        const a = get().active;
        if (!a) return null;
        const doneSets = a.items.flatMap((it, i) =>
          a.sets[i]!.filter((s) => s.done).map((s) => ({
            exerciseId: it.exerciseId,
            weightKg: s.weightKg,
            reps: s.reps,
          })),
        );
        const kcal = liveKcal({ ...a, segments: closeSegment(a, now) }, now);
        const minutes = (now - a.startedAt) / 60_000;

        const db = await getDb();
        const bestRows = await db.bests.bulkGet([...new Set(doneSets.map((s) => s.exerciseId))]);
        const previous: Record<string, number> = {};
        for (const b of bestRows) if (b) previous[b.exerciseId] = b.weightKg;
        // Only count a PR once there is history for that exercise.
        const prs = findPRs(doneSets, previous).filter((p) => p.exerciseId in previous);
        const best = new Map<string, number>();
        for (const s of doneSets)
          if (s.reps > 0)
            best.set(
              s.exerciseId,
              Math.max(best.get(s.exerciseId) ?? 0, s.weightKg, previous[s.exerciseId] ?? 0),
            );
        await db.bests.bulkPut(
          [...best].map(([exerciseId, weightKg]) => ({ exerciseId, weightKg })),
        );
        await db.last_sets.bulkPut(
          a.items
            .map((it, i) => ({
              exerciseId: it.exerciseId,
              sets: a.sets[i]!.filter((s) => s.done).map((s) => ({
                setNo: s.setNo,
                reps: s.reps,
                weightKg: s.weightKg,
              })),
              at: now,
            }))
            .filter((x) => x.sets.length),
        );

        void enqueue('workout_sessions', 'upsert', {
          id: a.sessionId,
          gym_id: a.gymId,
          template_id: a.templateId,
          started_at: new Date(a.startedAt).toISOString(),
          ended_at: new Date(now).toISOString(),
          active_minutes: Math.round(minutes * 10) / 10,
          kcal_burned: Math.round(kcal * 10) / 10,
          status: 'done',
        });
        void cancelRestEnd(a.sessionId);

        const names = new Map(a.items.map((it) => [it.exerciseId, it.name]));
        const summary: WorkoutSummary = {
          sessionId: a.sessionId,
          title: a.title,
          durationSec: Math.round((now - a.startedAt) / 1000),
          sets: doneSets.length,
          volumeKg: volumeKg(doneSets),
          kcal: displayKcal(kcal),
          prs: prs.map((p) => ({ ...p, name: names.get(p.exerciseId) ?? p.exerciseId })),
          finishedAt: now,
        };
        set({ active: null, summary });
        return summary;
      },

      abandon(now = Date.now()) {
        const a = get().active;
        if (!a) return;
        void enqueue('workout_sessions', 'upsert', {
          id: a.sessionId,
          gym_id: a.gymId,
          template_id: a.templateId,
          started_at: new Date(a.startedAt).toISOString(),
          ended_at: new Date(now).toISOString(),
          status: 'abandoned',
        });
        void cancelRestEnd(a.sessionId);
        set({ active: null });
      },

      clearSummary() {
        set({ summary: null });
      },
    }),
    { name: 'repsutra-workout', version: 1 },
  ),
);

// Mirror the active workout into IndexedDB as a second copy (survives localStorage eviction).
useWorkout.subscribe((s) => {
  void getDb()
    .then(async (db) => {
      if (s.active) await db.active_session.put({ id: 'current', state: s.active });
      else await db.active_session.delete('current');
    })
    .catch(() => {});
});

/** If localStorage lost the workout but IndexedDB still has it, restore it. */
export async function restoreFromDexie(): Promise<void> {
  if (useWorkout.getState().active) return;
  const row = await getDb()
    .then((db) => db.active_session.get('current'))
    .catch(() => undefined);
  if (row?.state) useWorkout.setState({ active: row.state as ActiveWorkout });
}
