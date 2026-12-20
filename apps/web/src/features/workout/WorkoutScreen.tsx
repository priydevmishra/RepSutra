import { Check, ChevronDown, ChevronLeft, Plus, Repeat, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { displayKcal, swapAlternatives, type Exercise } from '@repsutra/shared';
import { cap, fmtDuration, fmtKg, fmtTarget } from '../../lib/format.ts';
import { keepAwake } from '../../lib/native.ts';
import { useExercises } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { ListRow } from '../../ui/ListRow.tsx';
import { NumberStepper } from '../../ui/NumberStepper.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { ExerciseDemo } from './ExerciseDemo.tsx';
import { RestSheet } from './RestSheet.tsx';
import { liveKcal, useWorkout } from './store.ts';

export function WorkoutScreen() {
  const [, navigate] = useLocation();
  const w = useWorkout();
  const a = w.active;
  const [now, setNow] = useState(Date.now());
  const [showSteps, setShowSteps] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const available = useExercises(a?.gymId);

  useEffect(() => {
    void keepAwake(true);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(t);
      void keepAwake(false);
    };
  }, []);

  useEffect(() => {
    if (!a) navigate(w.summary ? '/workout/done' : '/', { replace: true });
  }, [a, w.summary, navigate]);

  if (!a) return null;
  const item = a.items[a.index];
  const sets = a.sets[a.index] ?? [];
  const isLast = a.index === a.items.length - 1;
  const minuteTick = Math.floor((now - a.startedAt) / 60_000);
  const kcal = displayKcal(liveKcal(a, a.startedAt + minuteTick * 60_000));
  const unit = item?.isTimed ? (item.kind === 'cardio' ? ' min' : ' s') : '';

  const finish = async () => {
    await w.finish();
    navigate('/workout/done', { replace: true });
  };

  const current: Exercise | undefined =
    item && available.data?.find((e) => e.id === item.exerciseId);
  const alternatives =
    current && available.data
      ? swapAlternatives(current, available.data).filter(
          (e) => !a.items.some((it) => it.exerciseId === e.id),
        )
      : [];

  return (
    <div className="flex min-h-full flex-col">
      <header className="safe-top flex h-14 items-center gap-2 border-b border-line px-2">
        <button
          type="button"
          aria-label="Previous exercise"
          disabled={a.index === 0}
          onClick={() => w.goTo(a.index - 1)}
          className="flex h-12 w-12 items-center justify-center disabled:opacity-30"
        >
          <ChevronLeft size={20} strokeWidth={1.75} />
        </button>
        <span className="num flex-1 text-center text-body">
          <span className="font-semibold">
            {a.index + 1} / {a.items.length}
          </span>
          <span className="text-muted"> · {fmtDuration((now - a.startedAt) / 1000)}</span>
        </span>
        <button
          type="button"
          aria-label="End workout"
          onClick={() => setConfirmQuit(true)}
          className="flex h-12 w-12 items-center justify-center"
        >
          <X size={20} strokeWidth={1.75} />
        </button>
      </header>

      {!item ? (
        <div className="p-6 text-center text-muted">This workout has no exercises.</div>
      ) : (
        <main className="mx-auto w-full max-w-xl flex-1 pb-28">
          <button
            type="button"
            className="block h-[40vh] max-h-80 w-full bg-surface"
            onClick={() => setShowSteps((x) => !x)}
            aria-expanded={showSteps}
            aria-label="Show instructions"
          >
            <ExerciseDemo
              exerciseId={item.exerciseId}
              frames={item.mediaFrames}
              muscle={item.primaryMuscles[0]}
              name={item.name}
              primary={item.primaryMuscles}
            />
          </button>
          <div className="px-4 pt-4">
            <div className="flex items-start gap-2">
              <h1 className="flex-1 text-section font-semibold">{item.name}</h1>
              <button
                type="button"
                className="flex h-12 items-center gap-1 text-caption text-muted"
                onClick={() => setShowSteps((x) => !x)}
              >
                How to <ChevronDown size={16} className={cx(showSteps && 'rotate-180')} />
              </button>
            </div>
            {showSteps && (
              <ol className="mb-3 list-decimal pl-5 text-body text-muted">
                {item.instructions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            )}
            <div className="mb-2 flex flex-wrap gap-2">
              {item.primaryMuscles.map((m) => (
                <Chip key={m} small>
                  {cap(m)}
                </Chip>
              ))}
            </div>
            <p className="num mb-1 text-body text-muted">
              {fmtTarget(item.sets, item.repsMin, item.repsMax, item.restSec, unit)}
            </p>
            <p className="num mb-4 text-caption text-muted">~{kcal} kcal est.</p>

            <ul className="flex flex-col gap-3">
              {sets.map((s, j) => (
                <li
                  key={s.id}
                  className={cx(
                    'rounded-card border bg-card p-3 shadow-card',
                    s.done ? 'border-accent ring-1 ring-accent' : 'border-line',
                  )}
                >
                  <div className="mb-2 flex items-center justify-between text-caption text-muted">
                    <span className="font-semibold text-fg">Set {s.setNo}</span>
                    <span className="num">
                      {s.prev
                        ? `Last: ${item.usesWeight ? `${fmtKg(s.prev.weightKg)} × ` : ''}${s.prev.reps}${unit}`
                        : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {item.usesWeight && (
                      <NumberStepper
                        label={`Set ${s.setNo} weight`}
                        unit="kg"
                        step={item.weightStep}
                        max={500}
                        value={s.weightKg}
                        onChange={(v) => w.updateSet(a.index, j, { weightKg: v })}
                      />
                    )}
                    <NumberStepper
                      label={`Set ${s.setNo} ${item.isTimed ? (item.kind === 'cardio' ? 'minutes' : 'seconds') : 'reps'}`}
                      unit={item.isTimed ? unit.trim() : 'reps'}
                      step={item.isTimed && item.kind !== 'cardio' ? 5 : 1}
                      max={item.isTimed ? 600 : 100}
                      value={s.reps}
                      onChange={(v) => w.updateSet(a.index, j, { reps: Math.round(v) })}
                    />
                    <button
                      type="button"
                      aria-label={s.done ? `Undo set ${s.setNo}` : `Complete set ${s.setNo}`}
                      aria-pressed={s.done}
                      onClick={() => w.toggleSet(a.index, j)}
                      className={cx(
                        'ml-auto flex h-12 w-12 items-center justify-center rounded-full border',
                        s.done ? 'border-accent bg-accent text-on-accent' : 'border-line',
                      )}
                    >
                      <Check size={20} strokeWidth={2} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <Button variant="ghost" className="mt-2" onClick={() => w.addSet(a.index)}>
              <Plus size={20} strokeWidth={1.75} /> Add set
            </Button>
          </div>
        </main>
      )}

      <div className="safe-bottom glass fixed inset-x-0 bottom-0 z-20 border-t border-line">
        <div className="mx-auto flex max-w-xl gap-3 px-4 py-3">
          <Button variant="secondary" onClick={() => setSwapping(true)} disabled={!item}>
            <Repeat size={20} strokeWidth={1.75} /> Swap
          </Button>
          {isLast ? (
            <Button className="flex-1" onClick={finish}>
              Finish workout
            </Button>
          ) : (
            <Button className="flex-1" onClick={() => w.goTo(a.index + 1)}>
              Next exercise
            </Button>
          )}
        </div>
      </div>

      <RestSheet />

      <Sheet open={swapping} onClose={() => setSwapping(false)} title="Swap exercise">
        {alternatives.length === 0 ? (
          <p className="py-4 text-muted">
            {available.isPending ? 'Loading…' : 'No alternatives with your equipment.'}
          </p>
        ) : (
          <ul className="max-h-[60dvh] divide-y divide-line overflow-y-auto">
            {alternatives.map((e) => (
              <li key={e.id}>
                <ListRow
                  title={e.name}
                  subtitle={cap(e.kind)}
                  chevron
                  onClick={() => {
                    w.swap(a.index, e);
                    setSwapping(false);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-caption text-muted">
          Swaps apply to this workout only. Edit the plan to change it for good.
        </p>
      </Sheet>

      <Sheet open={confirmQuit} onClose={() => setConfirmQuit(false)} title="End this workout?">
        <div className="flex flex-col gap-3">
          <Button full onClick={finish}>
            Finish and save
          </Button>
          <Button
            full
            variant="danger"
            onClick={() => {
              w.abandon();
              setConfirmQuit(false);
              navigate('/', { replace: true });
            }}
          >
            Discard workout
          </Button>
          <Button full variant="ghost" onClick={() => setConfirmQuit(false)}>
            Keep going
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
