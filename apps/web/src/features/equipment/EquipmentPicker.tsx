import { Box, Check } from 'lucide-react';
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
                      'flex w-full flex-col gap-2 rounded-[12px] border p-2 text-left',
                      on ? 'border-accent' : 'border-line',
                    )}
                  >
                    <EquipmentThumb item={e} />
                    <span className="flex min-h-10 items-center gap-2 px-1 text-caption font-semibold">
                      <span className="flex-1">{e.name}</span>
                      {on && (
                        <Check
                          size={20}
                          strokeWidth={1.75}
                          className="text-accent"
                          aria-label="Selected"
                        />
                      )}
                    </span>
                  </button>
                  {e.modelUrl && (
                    <button
                      type="button"
                      onClick={() => setViewing(e)}
                      aria-label={`View ${e.name} in 3D`}
                      className="absolute right-3 top-3 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-bg text-caption font-semibold"
                    >
                      <Box size={20} strokeWidth={1.75} aria-hidden />
                    </button>
                  )}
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
