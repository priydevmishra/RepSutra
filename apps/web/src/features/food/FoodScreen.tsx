import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  addDaysYmd,
  dayTimeline,
  localDate,
  remaining,
  sumItems,
  zonedTime,
  type FoodItem,
} from '@repsutra/shared';
import { fmtClock, fmtInt } from '../../lib/format.ts';
import { deleteMeal } from '../../lib/logs.ts';
import { useMe, useMeals, useToday, type Meal } from '../../lib/queries.ts';
import { useSync } from '../../lib/sync.ts';
import { BottomNav } from '../../ui/BottomNav.tsx';
import { Card } from '../../ui/Card.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { slotLabel } from '../today/Cards.tsx';
import { AddFoodSheet } from './AddFoodSheet.tsx';

/** Phase 3 plugs AI panels in here (estimate, meal plan, over-budget card). */
export interface FoodExtras {
  aiPanel?: (setItems: (i: FoodItem[], text: string) => void) => ReactNode;
  below?: (p: { date: string; overBy: number }) => ReactNode;
}

function Bar({ label, value, target }: { label: string; value: number; target: number }) {
  return (
    <div>
      <div className="num mb-1 flex justify-between text-caption">
        <span>{label}</span>
        <span className="text-muted">
          {Math.round(value)} / {target} g
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-surface">
        <div
          className="h-1.5 rounded-full bg-accent"
          style={{ width: `${Math.min(100, (value / Math.max(1, target)) * 100)}%` }}
        />
      </div>
    </div>
  );
}

export function FoodScreen({ extras }: { extras?: FoodExtras } = {}) {
  const me = useMe();
  const today = useToday();
  const tz = me.data?.profile.timezone ?? 'Asia/Kolkata';
  const todayYmd = localDate(tz);
  const [date, setDate] = useState(todayYmd);
  const [adding, setAdding] = useState<string | null>(null);
  const meals = useMeals(date);
  const ops = useSync((s) => s.pendingOps);
  const p = me.data?.profile;
  const targets = me.data?.targets;

  // Server meals + unsynced ones for this date, minus pending deletes.
  const deleted = new Set(
    ops.filter((o) => o.table === 'meal_logs' && o.op === 'delete').map((o) => o.row.id as string),
  );
  const pending: Meal[] = ops
    .filter(
      (o) =>
        o.table === 'meal_logs' &&
        o.op === 'upsert' &&
        localDate(tz, new Date(o.row.eaten_at as string)) === date,
    )
    .map((o) => ({
      id: o.row.id as string,
      eatenAt: o.row.eaten_at as string,
      mealSlot: o.row.meal_slot as string,
      description: o.row.description as string,
      items: o.row.items as FoodItem[],
      kcal: Number(o.row.kcal),
      proteinG: Number(o.row.protein_g),
      carbsG: Number(o.row.carbs_g),
      fatG: Number(o.row.fat_g),
      source: o.row.source as string,
    }));
  const list = [
    ...(meals.data?.meals ?? []).filter((m) => !pending.some((x) => x.id === m.id)),
    ...pending,
  ].filter((m) => !deleted.has(m.id));
  const eaten = sumItems(
    list.map((m) => ({ kcal: m.kcal, protein_g: m.proteinG, carbs_g: m.carbsG, fat_g: m.fatG })),
  );

  const timeline =
    date === todayYmd && today.data
      ? today.data.timeline
      : p
        ? dayTimeline({
            wake: p.wakeTime,
            sleep: p.sleepTime,
            gymTime: null,
            gymMinutes: p.gymDurationMin,
          })
        : [];
  const slots = timeline.filter((s) => s.kind === 'meal');
  const slotNames = new Set(slots.map((s) => s.slot));
  const extraSlots = [...new Set(list.map((m) => m.mealSlot).filter((s) => !slotNames.has(s)))];
  const left = targets
    ? remaining(
        {
          kcal: targets.kcal,
          proteinG: targets.proteinG,
          carbsG: targets.carbsG,
          fatG: targets.fatG,
        },
        eaten,
      )
    : null;
  const overBy = targets ? Math.round(eaten.kcal - targets.kcal) : 0;

  const label =
    date === todayYmd
      ? 'Today'
      : date === addDaysYmd(todayYmd, -1)
        ? 'Yesterday'
        : new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
          });
  const addAt =
    date === todayYmd
      ? new Date()
      : zonedTime(tz, date, slots.find((s) => s.slot === adding)?.time ?? '13:00');

  return (
    <>
      <TopBar title="Food" />
      <Screen nav>
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous day"
            className="flex h-12 w-12 items-center justify-center"
            onClick={() => setDate(addDaysYmd(date, -1))}
          >
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <span className="text-body font-semibold">{label}</span>
          <button
            type="button"
            aria-label="Next day"
            disabled={date >= todayYmd}
            className="flex h-12 w-12 items-center justify-center disabled:opacity-30"
            onClick={() => setDate(addDaysYmd(date, 1))}
          >
            <ChevronRight size={20} strokeWidth={1.75} />
          </button>
        </div>

        {targets && left ? (
          <Card className="mb-4">
            <p className="text-caption text-muted">{overBy > 0 ? 'Over target' : 'Remaining'}</p>
            <p className="num mb-3 text-big font-semibold">
              {fmtInt(overBy > 0 ? overBy : left.kcal)}{' '}
              <span className="text-body font-normal text-muted">kcal est.</span>
            </p>
            <div className="flex flex-col gap-2">
              <Bar label="Protein" value={eaten.proteinG} target={targets.proteinG} />
              <Bar label="Carbs" value={eaten.carbsG} target={targets.carbsG} />
              <Bar label="Fat" value={eaten.fatG} target={targets.fatG} />
            </div>
          </Card>
        ) : (
          <Card className="mb-4">
            <p className="text-muted">Add your body stats in Settings to see targets.</p>
          </Card>
        )}

        {extras?.below?.({ date, overBy })}

        {meals.isPending && !pending.length ? (
          <Skeleton lines={4} />
        ) : (
          <div className="flex flex-col gap-3">
            {[
              ...slots.map((s) => ({ slot: s.slot, time: s.time as string | null })),
              ...extraSlots.map((s) => ({ slot: s, time: null })),
            ].map(({ slot, time }) => {
              const inSlot = list.filter((m) => m.mealSlot === slot);
              const kcal = inSlot.reduce((a, m) => a + m.kcal, 0);
              return (
                <Card key={slot}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-body font-semibold">{slotLabel(slot)}</h2>
                      <p className="num text-caption text-muted">
                        {time ? fmtClock(time) : ''}
                        {kcal > 0 && `${time ? ' · ' : ''}${fmtInt(kcal)} kcal`}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="flex min-h-12 items-center gap-1 px-2 text-caption font-semibold text-accent"
                      onClick={() => setAdding(slot)}
                    >
                      <Plus size={18} strokeWidth={1.75} /> Add
                    </button>
                  </div>
                  {inSlot.map((m) => (
                    <div key={m.id} className="flex items-center gap-2 border-t border-line py-2">
                      <p className="flex-1 text-body">
                        {m.items.map((i) => `${i.quantity} ${i.unit} ${i.food}`).join(', ')}
                      </p>
                      <span className="num text-caption text-muted">{fmtInt(m.kcal)}</span>
                      <button
                        type="button"
                        aria-label="Delete meal"
                        className="flex h-12 w-10 items-center justify-center text-muted"
                        onClick={() => void deleteMeal(m.id)}
                      >
                        <Trash2 size={18} strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </Card>
              );
            })}
          </div>
        )}
      </Screen>
      <BottomNav />
      <AddFoodSheet
        slot={adding}
        date={addAt}
        onClose={() => setAdding(null)}
        aiPanel={extras?.aiPanel}
      />
    </>
  );
}
