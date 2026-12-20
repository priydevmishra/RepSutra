import { Footprints, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AI_TEXT_MAX, extraSteps, type FoodItem } from '@repsutra/shared';
import { useMe } from '../../lib/queries.ts';
import { api, ApiError, OfflineError } from '../../lib/api.ts';
import { fmtClock, fmtInt } from '../../lib/format.ts';
import { logMeal } from '../../lib/logs.ts';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';
import { slotLabel } from '../today/Cards.tsx';
import { FoodScreen } from './FoodScreen.tsx';

interface PlannedMeal {
  slot: string;
  time: string;
  items: FoodItem[];
  total_kcal: number;
}

const errText = (e: unknown) =>
  e instanceof OfflineError
    ? 'AI needs a connection. You can still add items manually.'
    : e instanceof ApiError
      ? e.message
      : 'Something went wrong';

/** "What did you eat?" → Estimate → editable items. */
function EstimatePanel({ onItems }: { onItems: (items: FoodItem[], text: string) => void }) {
  const [text, setText] = useState('');
  const est = useMutation({
    mutationFn: () =>
      api<{ items: FoodItem[]; fallback?: boolean }>('/ai/parse-food', {
        method: 'POST',
        body: { text: text.trim() },
      }),
    onSuccess: (r) => {
      if (!r.items.length) toast("Couldn't estimate that. Add items manually.");
      else onItems(r.items, text.trim());
    },
    onError: (e) => toast(errText(e)),
  });
  return (
    <div className="flex flex-col gap-2">
      <textarea
        aria-label="What did you eat?"
        placeholder="What did you eat? e.g. 2 roti, 1 katori dal, curd"
        maxLength={AI_TEXT_MAX}
        rows={2}
        className="w-full rounded-btn border border-line-strong bg-card p-3 text-body"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button
        variant="secondary"
        disabled={!text.trim() || est.isPending}
        onClick={() => est.mutate()}
      >
        <Sparkles size={20} strokeWidth={1.75} /> {est.isPending ? 'Estimating…' : 'Estimate'}
      </Button>
      <p className="text-caption text-muted">
        Estimates are editable. Totals are recalculated from the items.
      </p>
    </div>
  );
}

function MealList({
  meals,
  onLog,
  onSwap,
  busySlot,
}: {
  meals: PlannedMeal[];
  onLog: (m: PlannedMeal) => void;
  onSwap?: (m: PlannedMeal) => void;
  busySlot?: string | null;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {meals.map((m) => (
        <li key={m.slot} className="rounded-card border border-line bg-card shadow-card p-3">
          <div className="mb-1 flex justify-between">
            <span className="font-semibold">{slotLabel(m.slot)}</span>
            <span className="num text-caption text-muted">
              {fmtClock(m.time)} · {fmtInt(m.total_kcal)} kcal est.
            </span>
          </div>
          <p className="mb-2 text-body">
            {m.items
              .map((i) => `${i.quantity} ${i.unit} ${i.food}${i.grams ? ` (${i.grams} g)` : ''}`)
              .join(', ')}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => onLog(m)}>
              Log this
            </Button>
            {onSwap && (
              <Button variant="ghost" disabled={busySlot === m.slot} onClick={() => onSwap(m)}>
                {busySlot === m.slot ? 'Swapping…' : 'Swap'}
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const logPlanned = async (m: PlannedMeal) => {
  await logMeal({ slot: m.slot, items: m.items, source: 'ai_plan', description: 'Suggested meal' });
  toast(`Logged ${slotLabel(m.slot).toLowerCase()}`);
};

function Extras({ date, overBy }: { date: string; overBy: number }) {
  const me = useMe();
  const steps = extraSteps({ kcalOver: overBy, weightKg: me.data?.weightKg ?? 70 });
  const [open, setOpen] = useState(false);
  const [meals, setMeals] = useState<PlannedMeal[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [overOpen, setOverOpen] = useState(false);
  const plan = useMutation({
    mutationFn: (p: { slot?: string; avoid?: string[] } = {}) =>
      api<{ meals: PlannedMeal[]; message?: string }>('/ai/meal-plan', {
        method: 'POST',
        body: { date, ...p },
      }),
    onError: (e) => toast(errText(e)),
  });
  const over = useMutation({
    mutationFn: () =>
      api<{ extraSteps: number; kcalOver: number; message: string; adjustedMeals: PlannedMeal[] }>(
        '/ai/over-budget',
        { method: 'POST', body: { date } },
      ),
    onError: (e) => toast(errText(e)),
  });

  return (
    <>
      {overBy > 150 && (
        <Card className="mb-4">
          <p className="num text-body">
            Over by {fmtInt(overBy)} kcal · Option:{' '}
            {steps > 0 ? `~${fmtInt(steps)} extra steps today, ` : ''}lighter dinner
          </p>
          <Button
            variant="ghost"
            className="-ml-4"
            onClick={() => {
              setOverOpen(true);
              over.mutate();
            }}
          >
            See plan
          </Button>
        </Card>
      )}
      {overBy <= 0 && (
        <Button
          variant="secondary"
          full
          className="mb-4"
          disabled={plan.isPending}
          onClick={() => {
            setOpen(true);
            setMeals([]);
            setNote(null);
            plan.mutate({}, { onSuccess: (r) => (setMeals(r.meals), setNote(r.message ?? null)) });
          }}
        >
          <Sparkles size={20} strokeWidth={1.75} /> Suggest meals
        </Button>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="Suggested meals">
        <div className="max-h-[70dvh] overflow-y-auto">
          {plan.isPending && !meals.length ? (
            <p className="py-6 text-center text-muted">Planning…</p>
          ) : meals.length ? (
            <MealList
              meals={meals}
              busySlot={plan.isPending ? (plan.variables?.slot ?? null) : null}
              onLog={async (m) => {
                await logPlanned(m);
                setMeals((x) => x.filter((y) => y.slot !== m.slot));
              }}
              onSwap={(m) =>
                plan.mutate(
                  { slot: m.slot, avoid: m.items.map((i) => i.food) },
                  {
                    onSuccess: (r) =>
                      r.meals[0] &&
                      setMeals((x) => x.map((y) => (y.slot === m.slot ? r.meals[0]! : y))),
                  },
                )
              }
            />
          ) : (
            <p className="py-6 text-center text-muted">{note ?? 'No suggestions right now.'}</p>
          )}
        </div>
      </Sheet>

      <Sheet open={overOpen} onClose={() => setOverOpen(false)} title="Balance today">
        {over.isPending ? (
          <p className="py-6 text-center text-muted">Planning…</p>
        ) : over.data ? (
          <div className="flex max-h-[70dvh] flex-col gap-3 overflow-y-auto">
            {over.data.extraSteps > 0 && (
              <p className="num flex items-center gap-2 text-title font-semibold">
                <Footprints size={20} strokeWidth={1.75} className="text-accent" aria-hidden /> ~
                {fmtInt(over.data.extraSteps)} extra steps
              </p>
            )}
            <p className="text-body">{over.data.message}</p>
            {over.data.adjustedMeals.length > 0 && (
              <MealList meals={over.data.adjustedMeals} onLog={logPlanned} />
            )}
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

/** Food screen with the AI actions (phase 3). */
export function FoodWithAi() {
  return (
    <FoodScreen
      extras={{
        aiPanel: (set) => <EstimatePanel onItems={set} />,
        below: (p) => <Extras {...p} />,
      }}
    />
  );
}
