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
  const thumb = item ? (
    <EquipmentThumb item={item} className="h-full rounded-none !bg-none" />
  ) : null;
  return (
    <Sheet open={!!item} onClose={p.onClose} title={item?.name}>
      {item && (
        <div className="flex flex-col gap-4">
          <div className="stage relative aspect-square w-full overflow-hidden rounded-card border border-line">
            <Suspense fallback={thumb}>
              <Equipment3D
                id={item.id}
                category={item.category}
                url={item.modelUrl ? assetUrl(item.modelUrl) : null}
                fallback={thumb}
              />
            </Suspense>
            <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-card/70 px-3 py-1 text-overline font-semibold uppercase text-muted backdrop-blur">
              Drag to rotate · pinch to zoom
            </span>
          </div>
          {item.primaryMuscles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-overline font-semibold uppercase text-muted">Trains</span>
              {item.primaryMuscles.map((m) => (
                <Chip key={m} small>
                  {cap(m)}
                </Chip>
              ))}
            </div>
          )}
          {enables.length > 0 && (
            <div>
              <h3 className="mb-2 text-overline font-semibold uppercase text-muted">
                Exercises it enables
              </h3>
              <ul className="divide-y divide-line rounded-card border border-line bg-surface/50 px-4">
                {enables.map((e) => (
                  <li key={e.id} className="py-3 text-body">
                    {e.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
