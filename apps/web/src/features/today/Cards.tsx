import { Moon, Sun } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  localClock,
  toMinutes,
  waterPerSlotMl,
  zonedTime,
  addDaysYmd,
  type Slot,
} from '@repsutra/shared';
import { cap, fmtClock, fmtInt } from '../../lib/format.ts';
import { getOpenSleep, logWater, sleepEnd, sleepStart } from '../../lib/logs.ts';
import type { SleepState, Targets, Totals } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { NumberStepper } from '../../ui/NumberStepper.tsx';
import { ProgressRing } from '../../ui/ProgressRing.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';

const SLOT_LABEL: Record<string, string> = {
  pre_workout: 'Pre-workout meal',
  post_workout: 'Post-workout meal',
  gym: 'Gym',
};
export const slotLabel = (s: string) =>
  SLOT_LABEL[s] ?? cap(s.replace(/_\d+$/, '').replace('_', ' '));

export function TimelineCard({ timeline, now }: { timeline: Slot[]; now: Date }) {
  const items = timeline.filter((s) => s.kind !== 'water');
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const next = items.find((s) => toMinutes(s.time) >= nowMin);
  return (
    <Card>
      <h2 className="mb-2 text-body font-semibold">Today's timeline</h2>
      <ol className="flex flex-col">
        {items.map((s) => {
          const isNext = s === next;
          return (
            <li
              key={s.slot + s.time}
              className={cx(
                'flex min-h-10 items-center gap-3',
                toMinutes(s.time) < nowMin && 'text-muted',
              )}
            >
              <span
                className={cx('h-2 w-2 shrink-0 rounded-full', isNext ? 'bg-accent' : 'bg-line')}
                aria-hidden
              />
              <span className="num w-20 shrink-0 text-caption">{fmtClock(s.time)}</span>
              <span className={cx('flex-1', isNext && 'font-semibold text-accent')}>
                {slotLabel(s.slot)}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export function NutritionCard({
  totals,
  targets,
  onOpen,
}: {
  totals: Totals;
  targets: Targets | null;
  onOpen: () => void;
}) {
  if (!targets)
    return (
      <Card>
        <p className="text-muted">
          Add your height, weight and birth year in Settings to see calorie targets.
        </p>
      </Card>
    );
  const pct = Math.min(1, totals.kcalIn / targets.kcal);
  return (
    <Card>
      <button type="button" className="block w-full text-left" onClick={onOpen}>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-body font-semibold">Food</h2>
          <span className="num text-body">
            {fmtInt(totals.kcalIn)} / {fmtInt(targets.kcal)} kcal{' '}
            <span className="text-caption text-muted">est.</span>
          </span>
        </div>
        <div className="mb-2 h-1.5 rounded-full bg-surface">
          <div
            className={cx(
              'h-1.5 rounded-full',
              totals.kcalIn > targets.kcal + 150 ? 'bg-warn' : 'bg-accent',
            )}
            style={{ width: `${pct * 100}%` }}
          />
        </div>
        <p className="num text-caption text-muted">
          Protein {Math.round(totals.proteinG)} / {targets.proteinG} g
        </p>
      </button>
    </Card>
  );
}

export function WaterCard({
  totalMl,
  targetMl,
  timeline,
}: {
  totalMl: number;
  targetMl: number;
  timeline: Slot[];
}) {
  const [custom, setCustom] = useState(false);
  const [amount, setAmount] = useState(300);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const slotsLeft = timeline.filter(
    (s) => s.kind === 'water' && toMinutes(s.time) >= nowMin,
  ).length;
  const next = waterPerSlotMl(targetMl - totalMl, slotsLeft);
  const add = (ml: number) => {
    void logWater(ml);
    toast(`+${ml} ml`);
  };
  const btn = (ml: number) => ({
    onPointerDown: () => {
      longPressed.current = false;
      press.current = setTimeout(() => {
        longPressed.current = true;
        setCustom(true);
      }, 500);
    },
    onPointerUp: () => press.current && clearTimeout(press.current),
    onPointerLeave: () => press.current && clearTimeout(press.current),
    onClick: () => !longPressed.current && add(ml),
  });
  return (
    <Card>
      <div className="flex items-center gap-4">
        <div className="relative">
          <ProgressRing value={totalMl / Math.max(1, targetMl)} size={72} label="Water progress" />
          <span className="num absolute inset-0 flex items-center justify-center text-caption font-semibold">
            {Math.round((totalMl / Math.max(1, targetMl)) * 100)}%
          </span>
        </div>
        <div className="flex-1">
          <h2 className="text-body font-semibold">Water</h2>
          <p className="num text-body">
            {(Math.floor(totalMl / 100) / 10).toFixed(1)} /{' '}
            {(Math.floor(targetMl / 100) / 10).toFixed(1)} L
          </p>
          {next > 0 && <p className="num text-caption text-muted">Next: {next} ml</p>}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" className="flex-1" {...btn(250)}>
          +250
        </Button>
        <Button variant="secondary" className="flex-1" {...btn(500)}>
          +500
        </Button>
      </div>
      <Sheet open={custom} onClose={() => setCustom(false)} title="Add water">
        <div className="mb-4 flex justify-center">
          <NumberStepper
            label="Water amount"
            unit="ml"
            step={50}
            min={50}
            max={3000}
            value={amount}
            onChange={setAmount}
          />
        </div>
        <Button
          full
          onClick={() => {
            add(amount);
            setCustom(false);
          }}
        >
          Add {amount} ml
        </Button>
      </Sheet>
    </Card>
  );
}

/** Going to sleep (after 20:00) · I'm up (morning) · missed-log prompt · last night's duration. */
export function SleepCard({
  sleep,
  tz,
  usualWake,
  usualSleep,
  date,
}: {
  sleep: SleepState;
  tz: string;
  usualWake: string;
  usualSleep: string;
  date: string;
}) {
  const [, force] = useState(0);
  const [askBed, setAskBed] = useState<Date | null>(null);
  const [bed, setBed] = useState(usualSleep);
  const now = new Date();
  const nowMin = toMinutes(localClock(tz, now));
  const localOpen = getOpenSleep();
  const open = localOpen ?? (sleep.open ? { id: sleep.open.id, start: sleep.open.start } : null);
  const wokeToday = !!sleep.lastNight;
  const wakeMin = toMinutes(usualWake);

  const up = async (at: Date) => {
    if (!open) {
      setAskBed(at);
      return;
    }
    await sleepEnd({ tz, at, serverOpen: open });
    toast('Good morning');
    force((x) => x + 1);
  };

  let body;
  if (open && nowMin < 12 * 60) {
    body = (
      <Button full onClick={() => up(new Date())}>
        <Sun size={20} strokeWidth={1.75} /> I'm up
      </Button>
    );
  } else if (!wokeToday && nowMin >= wakeMin + 120 && nowMin < 15 * 60) {
    const chips = [-60, -30, 0, 30, 60].map((d) => wakeMin + d);
    body = (
      <>
        <p className="mb-2 text-body">When did you wake up?</p>
        <div className="flex flex-wrap gap-2">
          {chips.map((m) => {
            const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
            return (
              <Chip key={m} onClick={() => up(zonedTime(tz, date, hhmm))}>
                {fmtClock(hhmm)}
              </Chip>
            );
          })}
        </div>
      </>
    );
  } else if (!wokeToday && nowMin < 12 * 60) {
    body = (
      <Button full variant="secondary" onClick={() => up(new Date())}>
        <Sun size={20} strokeWidth={1.75} /> I'm up
      </Button>
    );
  } else if (nowMin >= 20 * 60 && !open) {
    body = (
      <Button
        full
        variant="secondary"
        onClick={async () => {
          await sleepStart();
          toast('Good night');
          force((x) => x + 1);
        }}
      >
        <Moon size={20} strokeWidth={1.75} /> Going to sleep
      </Button>
    );
  } else if (open) {
    body = (
      <p className="text-muted">Sleeping since {fmtClock(localClock(tz, new Date(open.start)))}</p>
    );
  } else {
    body = (
      <p className="num text-body">
        {sleep.lastNight
          ? `Last night: ${sleep.lastNight.hours} h · up at ${fmtClock(sleep.lastNight.wake)}`
          : 'No sleep logged last night'}
      </p>
    );
  }

  return (
    <Card>
      <h2 className="mb-2 text-body font-semibold">Sleep</h2>
      {body}
      <Sheet open={!!askBed} onClose={() => setAskBed(null)} title="When did you go to bed?">
        <input
          type="time"
          aria-label="Bedtime"
          className="mb-4 h-12 w-full rounded-btn border border-line-strong bg-card px-3"
          value={bed}
          onChange={(e) => setBed(e.target.value)}
        />
        <Button
          full
          onClick={async () => {
            const at = askBed!;
            let start = zonedTime(tz, date, bed);
            if (start >= at) start = zonedTime(tz, addDaysYmd(date, -1), bed);
            await sleepEnd({ tz, at, start, source: 'prompt' });
            setAskBed(null);
            toast('Saved');
            force((x) => x + 1);
          }}
        >
          Save
        </Button>
      </Sheet>
    </Card>
  );
}
