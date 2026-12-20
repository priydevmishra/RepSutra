import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { PersonStanding, Play } from 'lucide-react';
import type { Equipment, Exercise, TemplateExercise } from '@repsutra/shared';
import { cap, WEEKDAYS } from '../../lib/format.ts';
import {
  activeGym,
  useAllExercises,
  useEquipment,
  useGyms,
  usePlan,
  useToday,
} from '../../lib/queries.ts';
import { BottomNav } from '../../ui/BottomNav.tsx';
import { Card } from '../../ui/Card.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { EquipmentThumb } from '../equipment/EquipmentThumb.tsx';
import { ExerciseGuideSheet, type GuideItem } from './ExerciseGuideSheet.tsx';

// Benches support another piece of kit, so they go last in the label and never get the picture.
const SUPPORT = new Set(['flat_bench', 'adjustable_bench', 'squat_rack']);

/**
 * Today's session: the machines and exercises in today's plan (or another plan day). Tapping
 * one opens the 3D demo with steps in English or Hindi.
 */
export function SessionScreen() {
  const today = useToday();
  const gyms = useGyms();
  const gymId = today.data?.gymId ?? activeGym(gyms.data)?.id ?? null;
  const plan = usePlan(gymId);
  const equipment = useEquipment();
  const all = useAllExercises();
  const todayWd = today.data?.isoWeekday ?? ((new Date().getDay() + 6) % 7) + 1;
  const [day, setDay] = useState<number | null>(null);
  const [open, setOpen] = useState<GuideItem | null>(null);

  const weekday = day ?? todayWd;
  const template =
    day == null
      ? (today.data?.template ?? null)
      : (plan.data?.find((t) => t.isoWeekday === day) ?? null);
  const workoutDays = (plan.data ?? [])
    .filter((t) => !t.isRestDay && t.exercises.length > 0)
    .sort((a, b) => a.isoWeekday - b.isoWeekday);

  const exById = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const e of all.data ?? []) m.set(e.id, e);
    for (const e of today.data?.exercises ?? []) m.set(e.id, e);
    return m;
  }, [all.data, today.data?.exercises]);
  const eqById = useMemo(
    () => new Map((equipment.data ?? []).map((e) => [e.id, e])),
    [equipment.data],
  );

  const items = (template?.isRestDay ? [] : (template?.exercises ?? []))
    .slice()
    .sort((a, b) => a.position - b.position)
    .flatMap((slot) => {
      const exercise = exById.get(slot.exerciseId);
      if (!exercise) return [];
      const kit = [...exercise.equipment]
        .sort((a, b) => Number(SUPPORT.has(a)) - Number(SUPPORT.has(b)))
        .map((id) => eqById.get(id))
        .filter((e): e is Equipment => !!e);
      return [{ slot, exercise, kit }];
    });

  const loading = today.isPending || (all.isPending && !today.data);

  return (
    <>
      <TopBar title="Today's session" />
      <Screen nav>
        {workoutDays.length > 0 && (
          <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {workoutDays.map((t) => (
              <Chip
                key={t.isoWeekday}
                selected={t.isoWeekday === weekday}
                onClick={() => setDay(t.isoWeekday === todayWd ? null : t.isoWeekday)}
              >
                {t.isoWeekday === todayWd ? 'Today' : WEEKDAYS[t.isoWeekday - 1]}
              </Chip>
            ))}
          </div>
        )}

        {loading ? (
          <Skeleton lines={4} />
        ) : !today.data && !plan.data ? (
          <EmptyState
            text="Couldn't load your plan. Check your connection."
            action="Try again"
            onAction={() => today.refetch()}
          />
        ) : items.length === 0 ? (
          <Card className="text-center">
            <h2 className="text-title font-semibold">Rest day</h2>
            <p className="mt-1 text-body text-muted">
              No machines today.{' '}
              {workoutDays.length > 0
                ? 'Pick another day above to preview its exercises.'
                : 'Set up your plan to see exercises here.'}
            </p>
            {workoutDays.length === 0 && (
              <Link
                href="/plan"
                className="mt-3 inline-block text-caption font-semibold text-accent"
              >
                Edit plan
              </Link>
            )}
          </Card>
        ) : (
          <>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-section font-semibold">{template?.name}</h2>
              <span className="num text-caption text-muted">{items.length} exercises</span>
            </div>
            <p className="mb-4 text-caption text-muted">
              Tap a machine to watch how it's done · हिंदी में भी
            </p>
            <ul className="flex flex-col gap-3">
              {items.map(({ slot, exercise, kit }) => (
                <li key={slot.id}>
                  <Row
                    slot={slot}
                    exercise={exercise}
                    kit={kit}
                    onOpen={() =>
                      setOpen({
                        exercise,
                        slot,
                        equipment: kit.map((k) => k.name).join(' + ') || 'No equipment',
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </Screen>
      <ExerciseGuideSheet item={open} onClose={() => setOpen(null)} />
      <BottomNav />
    </>
  );
}

function Row(p: {
  slot: TemplateExercise;
  exercise: Exercise;
  kit: Equipment[];
  onOpen: () => void;
}) {
  const { slot, exercise, kit } = p;
  const main = kit[0];
  const reps =
    slot.repsMin === slot.repsMax ? `${slot.repsMin}` : `${slot.repsMin}–${slot.repsMax}`;
  return (
    <button
      type="button"
      onClick={p.onOpen}
      className="pressable flex w-full items-center gap-3 rounded-card border border-line bg-card p-3 text-left shadow-card"
    >
      <div className="w-[72px] shrink-0">
        {main ? (
          <EquipmentThumb item={main} />
        ) : (
          <div className="stage flex aspect-square w-full items-center justify-center rounded-inner text-muted">
            <PersonStanding size={30} strokeWidth={1.5} aria-hidden />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-overline font-semibold uppercase text-muted">
          {kit.map((k) => k.name).join(' + ') || 'No equipment'}
        </p>
        <p className="truncate text-body font-semibold">{exercise.name}</p>
        <p className="num text-caption text-muted">
          {slot.sets} × {reps}
          {slot.isTimed ? 's' : ''} · {cap(exercise.primaryMuscles[0] ?? exercise.kind)}
        </p>
      </div>
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"
        aria-hidden
      >
        <Play size={18} strokeWidth={2} />
      </span>
    </button>
  );
}
