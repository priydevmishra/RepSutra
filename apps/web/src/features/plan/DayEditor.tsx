import { ArrowLeft, GripVertical, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import {
  MUSCLE_GROUPS,
  dayName,
  defaultsFor,
  type Exercise,
  type TemplateExercise,
  type WorkoutTemplate,
} from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { cap, fmtTarget, WEEKDAYS_LONG } from '../../lib/format.ts';
import { uuid } from '../../lib/ids.ts';
import {
  activeGym,
  keys,
  queryClient,
  useAllExercises,
  useExercises,
  useGyms,
  usePlan,
} from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { NumberStepper } from '../../ui/NumberStepper.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { toast } from '../../ui/Toast.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { ExercisePicker } from './ExercisePicker.tsx';

const ROW_H = 64;

/** Move an item in a list (pure; used by drag-to-reorder). */
export function move<T>(list: T[], from: number, to: number): T[] {
  const out = [...list];
  const [x] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x!);
  return out;
}

export function DayEditor({ weekday }: { weekday: number }) {
  const [, navigate] = useLocation();
  const gyms = useGyms();
  const gym = activeGym(gyms.data);
  const plan = usePlan(gym?.id);
  const available = useExercises(gym?.id);
  const all = useAllExercises();
  const template = plan.data?.find((t) => t.isoWeekday === weekday);

  const [draft, setDraft] = useState<WorkoutTemplate | null>(null);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [copying, setCopying] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (template && !dirty) setDraft(template);
  }, [template, dirty]);

  const byId = useMemo(() => new Map((all.data ?? []).map((e) => [e.id, e])), [all.data]);
  const availableIds = useMemo(
    () => new Set((available.data ?? []).map((e) => e.id)),
    [available.data],
  );

  const change = (patch: Partial<WorkoutTemplate>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setDirty(true);
  };
  const setItems = (items: TemplateExercise[]) =>
    change({ exercises: items.map((x, i) => ({ ...x, position: i })) });

  const save = useMutation({
    mutationFn: (t: WorkoutTemplate) =>
      api<WorkoutTemplate>(`/plan/${t.id}`, {
        method: 'PUT',
        body: {
          name: t.isRestDay ? 'Rest' : t.name || dayName(t.muscleGroups),
          muscleGroups: t.muscleGroups,
          isRestDay: t.isRestDay,
          exercises: t.exercises,
        },
      }),
    onSuccess: () => {
      setDirty(false);
      void queryClient.invalidateQueries({ queryKey: keys.plan(gym?.id) });
      void queryClient.invalidateQueries({ queryKey: keys.today });
      toast('Saved');
      navigate('/plan');
    },
    onError: (e) => toast((e as Error).message),
  });

  const suggest = useMutation({
    mutationFn: () =>
      api<TemplateExercise[]>('/plan/suggest', {
        method: 'POST',
        body: { gymId: gym!.id, muscleGroups: draft!.muscleGroups },
      }),
    onSuccess: (items) => setItems(items),
    onError: (e) => toast((e as Error).message),
  });

  // Drag to reorder.
  const drag = useRef<{ from: number; startY: number } | null>(null);
  const [dragOffset, setDragOffset] = useState<{ index: number; dy: number } | null>(null);
  // Swipe to delete.
  const swipe = useRef<{ index: number; startX: number } | null>(null);
  const [swipeDx, setSwipeDx] = useState<{ index: number; dx: number } | null>(null);

  if (!draft) return <Skeleton className="p-4" lines={5} />;
  const items = draft.exercises;

  return (
    <>
      <TopBar
        title={WEEKDAYS_LONG[weekday - 1]}
        leading={
          <button
            type="button"
            aria-label="Back"
            className="-ml-3 flex h-12 w-12 items-center justify-center"
            onClick={() => navigate('/plan')}
          >
            <ArrowLeft size={20} strokeWidth={1.75} />
          </button>
        }
      />
      <Screen
        footer={
          <Button full disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>
            Save day
          </Button>
        }
      >
        <label className="mb-4 flex min-h-12 items-center justify-between">
          <span className="text-body font-semibold">Rest day</span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={draft.isRestDay}
            onChange={(e) => change({ isRestDay: e.target.checked })}
          />
        </label>

        {!draft.isRestDay && (
          <>
            <p className="mb-2 text-caption text-muted">Muscle groups</p>
            <div className="mb-4 flex flex-wrap gap-2">
              {MUSCLE_GROUPS.map((m) => {
                const on = draft.muscleGroups.includes(m);
                return (
                  <Chip
                    key={m}
                    selected={on}
                    onClick={() => {
                      const groups = on
                        ? draft.muscleGroups.filter((x) => x !== m)
                        : [...draft.muscleGroups.filter((x) => x !== 'full body'), m];
                      change({ muscleGroups: groups, name: dayName(groups) });
                    }}
                  >
                    {cap(m)}
                  </Chip>
                );
              })}
            </div>

            <div className="mb-3 flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                disabled={!draft.muscleGroups.length || suggest.isPending}
                onClick={() => suggest.mutate()}
              >
                <Sparkles size={20} strokeWidth={1.75} /> Suggest exercises
              </Button>
              <Button variant="secondary" onClick={() => setCopying(true)}>
                Copy from…
              </Button>
            </div>

            <ul className="relative mb-3">
              {items.map((it, i) => {
                const ex = byId.get(it.exerciseId);
                const missing = availableIds.size > 0 && !availableIds.has(it.exerciseId);
                const dy = dragOffset?.index === i ? dragOffset.dy : 0;
                const dx = swipeDx?.index === i ? swipeDx.dx : 0;
                return (
                  <li
                    key={it.id}
                    className="relative flex items-center gap-1 border-b border-line bg-bg"
                    style={{
                      height: ROW_H,
                      transform: `translate(${dx}px, ${dy}px)`,
                      zIndex: dy ? 2 : 1,
                      opacity: dx < -60 ? 0.5 : 1,
                    }}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).closest('[data-handle]')) return;
                      swipe.current = { index: i, startX: e.clientX };
                    }}
                    onPointerMove={(e) => {
                      if (swipe.current?.index === i) {
                        const d = Math.min(0, e.clientX - swipe.current.startX);
                        if (d < -10) setSwipeDx({ index: i, dx: d });
                      }
                    }}
                    onPointerUp={() => {
                      if (swipe.current?.index === i && (swipeDx?.dx ?? 0) < -96) {
                        setItems(items.filter((_, k) => k !== i));
                        toast('Removed');
                      }
                      swipe.current = null;
                      setSwipeDx(null);
                    }}
                    onPointerCancel={() => {
                      swipe.current = null;
                      setSwipeDx(null);
                    }}
                  >
                    <button
                      type="button"
                      data-handle
                      aria-label={`Reorder ${ex?.name ?? it.exerciseId}`}
                      className="flex h-12 w-10 shrink-0 touch-none items-center justify-center text-muted"
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        drag.current = { from: i, startY: e.clientY };
                        setDragOffset({ index: i, dy: 0 });
                      }}
                      onPointerMove={(e) =>
                        drag.current &&
                        setDragOffset({
                          index: drag.current.from,
                          dy: e.clientY - drag.current.startY,
                        })
                      }
                      onPointerUp={(e) => {
                        if (drag.current) {
                          const to =
                            drag.current.from +
                            Math.round((e.clientY - drag.current.startY) / ROW_H);
                          if (to !== drag.current.from)
                            setItems(move(items, drag.current.from, to));
                        }
                        drag.current = null;
                        setDragOffset(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp' && i > 0) setItems(move(items, i, i - 1));
                        if (e.key === 'ArrowDown' && i < items.length - 1)
                          setItems(move(items, i, i + 1));
                      }}
                    >
                      <GripVertical size={20} strokeWidth={1.75} />
                    </button>
                    <ListRow
                      className="flex-1"
                      title={ex?.name ?? it.exerciseId}
                      subtitle={
                        <>
                          {fmtTarget(
                            it.sets,
                            it.repsMin,
                            it.repsMax,
                            it.restSec,
                            it.isTimed ? (ex?.kind === 'cardio' ? ' min' : ' s') : '',
                          )}
                          {it.swappedFrom && ' · swapped'}
                          {missing && ' · not available in this gym'}
                        </>
                      }
                      chevron
                      onClick={() => setEditing(i)}
                    />
                  </li>
                );
              })}
            </ul>
            {items.length > 0 && (
              <p className="mb-3 text-caption text-muted">
                Drag the handle to reorder. Swipe left to remove.
              </p>
            )}
            <Button variant="secondary" full onClick={() => setPicking(true)}>
              <Plus size={20} strokeWidth={1.75} /> Add exercise
            </Button>
          </>
        )}
      </Screen>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        exercises={available.data ?? []}
        exclude={items.map((x) => x.exerciseId)}
        onPick={(e: Exercise) => {
          setItems([
            ...items,
            { id: uuid(), exerciseId: e.id, position: items.length, ...defaultsFor(e) },
          ]);
          setPicking(false);
        }}
      />

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing !== null ? byId.get(items[editing]?.exerciseId ?? '')?.name : ''}
      >
        {editing !== null && items[editing] && (
          <ItemEditor
            item={items[editing]!}
            timedUnit={byId.get(items[editing]!.exerciseId)?.kind === 'cardio' ? 'min' : 's'}
            onChange={(x) => setItems(items.map((it, k) => (k === editing ? x : it)))}
            onDelete={() => {
              setItems(items.filter((_, k) => k !== editing));
              setEditing(null);
            }}
          />
        )}
      </Sheet>

      <Sheet open={copying} onClose={() => setCopying(false)} title="Copy from another day">
        <ul className="divide-y divide-line">
          {(plan.data ?? [])
            .filter((t) => t.isoWeekday !== weekday && !t.isRestDay)
            .map((t) => (
              <li key={t.id}>
                <ListRow
                  title={WEEKDAYS_LONG[t.isoWeekday - 1]}
                  subtitle={t.name}
                  chevron
                  onClick={() => {
                    change({ muscleGroups: t.muscleGroups, name: t.name, isRestDay: false });
                    setItems(t.exercises.map((x) => ({ ...x, id: uuid() })));
                    setCopying(false);
                  }}
                />
              </li>
            ))}
        </ul>
      </Sheet>
    </>
  );
}

function ItemEditor(p: {
  item: TemplateExercise;
  timedUnit: string;
  onChange: (x: TemplateExercise) => void;
  onDelete: () => void;
}) {
  const it = p.item;
  const set = (patch: Partial<TemplateExercise>) => p.onChange({ ...it, ...patch });
  const repsLabel = it.isTimed ? `(${p.timedUnit})` : '';
  const row = 'flex items-center justify-between gap-3 py-2';
  return (
    <div className="flex flex-col">
      <div className={row}>
        <span>Sets</span>
        <NumberStepper
          label="Sets"
          step={1}
          min={1}
          max={10}
          value={it.sets}
          onChange={(v) => set({ sets: Math.round(v) })}
        />
      </div>
      <div className={row}>
        <span>
          Min {it.isTimed ? 'time' : 'reps'} {repsLabel}
        </span>
        <NumberStepper
          label="Minimum reps"
          step={1}
          min={1}
          max={100}
          value={it.repsMin}
          onChange={(v) =>
            set({ repsMin: Math.round(v), repsMax: Math.max(Math.round(v), it.repsMax) })
          }
        />
      </div>
      <div className={row}>
        <span>
          Max {it.isTimed ? 'time' : 'reps'} {repsLabel}
        </span>
        <NumberStepper
          label="Maximum reps"
          step={1}
          min={1}
          max={100}
          value={it.repsMax}
          onChange={(v) =>
            set({ repsMax: Math.round(v), repsMin: Math.min(Math.round(v), it.repsMin) })
          }
        />
      </div>
      <div className={row}>
        <span>Rest (s)</span>
        <NumberStepper
          label="Rest seconds"
          step={15}
          min={0}
          max={600}
          value={it.restSec}
          onChange={(v) => set({ restSec: Math.round(v) })}
        />
      </div>
      <div className={row}>
        <span>Target (kg)</span>
        <NumberStepper
          label="Target weight"
          step={2.5}
          min={0}
          max={500}
          value={it.targetWeightKg ?? 0}
          onChange={(v) => set({ targetWeightKg: v || null })}
        />
      </div>
      <Button variant="danger" className="mt-3" onClick={p.onDelete}>
        <Trash2 size={20} strokeWidth={1.75} /> Remove from day
      </Button>
    </div>
  );
}
