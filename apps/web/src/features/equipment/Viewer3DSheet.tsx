import { lazy, Suspense, useMemo } from 'react';
import type { Equipment, Exercise } from '@repsutra/shared';
import { assetUrl } from '../../lib/env.ts';
import { cap } from '../../lib/format.ts';
import { Chip } from '../../ui/Chip.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { EquipmentThumb } from './EquipmentThumb.tsx';

const Equipment3D = lazy(() => import('./Equipment3D.tsx'));

export function Viewer3DSheet(p: {
  item: Equipment | null;
  exercises: Exercise[];
  onClose: () => void;
}) {
  const item = p.item;
  const enables = useMemo(
    () => (item ? p.exercises.filter((e) => e.equipment.includes(item.id)) : []),
    [item, p.exercises],
  );
  const thumb = item ? <EquipmentThumb item={item} className="h-full" /> : null;
  return (
    <Sheet open={!!item} onClose={p.onClose} title={item?.name}>
      {item && (
        <div className="flex flex-col gap-4">
          <div className="aspect-square w-full overflow-hidden rounded-[12px] bg-surface">
            {item.modelUrl ? (
              <Suspense fallback={thumb}>
                <Equipment3D url={assetUrl(item.modelUrl)} fallback={thumb} />
              </Suspense>
            ) : (
              thumb
            )}
          </div>
          {item.primaryMuscles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {item.primaryMuscles.map((m) => (
                <Chip key={m} small>
                  {cap(m)}
                </Chip>
              ))}
            </div>
          )}
          {enables.length > 0 && (
            <div>
              <h3 className="mb-1 text-caption text-muted">Exercises it enables</h3>
              <p className="text-body">{enables.map((e) => e.name).join(', ')}</p>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
