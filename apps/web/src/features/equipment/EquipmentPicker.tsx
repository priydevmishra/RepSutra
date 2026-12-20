import { Check } from 'lucide-react';
import { useState } from 'react';
import type { Equipment, EquipmentCategory } from '@repsutra/shared';
import { useAllExercises, useEquipment } from '../../lib/queries.ts';
import { cx } from '../../ui/cx.ts';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { EquipmentThumb } from './EquipmentThumb.tsx';
import { Viewer3DSheet } from './Viewer3DSheet.tsx';

const TABS: { value: EquipmentCategory; label: string }[] = [
  { value: 'machine', label: 'Machines' },
  { value: 'free_weight', label: 'Free weights' },
  { value: 'bodyweight', label: 'Bodyweight' },
  { value: 'cardio', label: 'Cardio' },
];

export const PRESETS: Record<'common' | 'home', string[]> = {
  common: [
    'chest_press_machine',
    'pec_deck',
    'lat_pulldown',
    'seated_cable_row',
    'shoulder_press_machine',
    'leg_press',
    'leg_extension',
    'leg_curl',
    'cable_crossover',
    'dumbbells',
    'barbell',
    'ez_bar',
    'flat_bench',
    'adjustable_bench',
    'squat_rack',
    'pullup_bar',
    'dip_station',
    'treadmill',
    'stationary_bike',
  ],
  home: ['dumbbells', 'flat_bench'],
};

export function EquipmentPicker(p: { selected: Set<string>; onChange: (s: Set<string>) => void }) {
  const [tab, setTab] = useState<EquipmentCategory>('machine');
  const [viewing, setViewing] = useState<Equipment | null>(null);
  const eq = useEquipment();
  const exercises = useAllExercises();

  const toggle = (id: string) => {
    const next = new Set(p.selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    p.onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl label="Equipment type" value={tab} options={TABS} onChange={setTab} />
      {eq.isPending ? (
        <Skeleton lines={4} />
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {(eq.data ?? [])
            .filter((e) => e.category === tab)
            .map((e) => {
              const on = p.selected.has(e.id);
              return (
                <li key={e.id} className="relative">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(e.id)}
                    className={cx(
                      'pressable flex w-full flex-col gap-1 rounded-card border bg-card p-1.5 text-left shadow-card',
                      on ? 'border-accent ring-1 ring-accent' : 'border-line',
                    )}
                  >
                    <EquipmentThumb item={e} />
                    <span className="flex min-h-11 items-center gap-2 px-2 pb-0.5 text-caption font-semibold leading-tight">
                      <span className="flex-1">{e.name}</span>
                      <span
                        className={cx(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150',
                          on ? 'border-accent bg-accent text-on-accent' : 'border-line-strong',
                        )}
                      >
                        {on && <Check size={13} strokeWidth={3} aria-label="Selected" />}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewing(e)}
                    aria-label={`View ${e.name} in 3D`}
                    className="pressable absolute right-1.5 top-1.5 flex h-12 w-12 items-center justify-center"
                  >
                    <span className="glass flex h-7 items-center rounded-full border border-line px-2.5 text-[11px] font-bold tracking-[0.04em] text-fg shadow-raised">
                      3D
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
      )}
      <Viewer3DSheet
        item={viewing}
        exercises={exercises.data ?? []}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}
