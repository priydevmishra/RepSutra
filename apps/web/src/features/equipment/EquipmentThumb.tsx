import { useState } from 'react';
import type { Equipment } from '@repsutra/shared';
import { assetUrl } from '../../lib/env.ts';

/** Simple line pictograms per category, the last fallback if no render loads. */
const PICTO: Record<Equipment['category'], string> = {
  machine: 'M14 50h36M18 50V18h8v32M26 26h16l4 10H30M42 18v8',
  free_weight: 'M12 32h40M16 22v20M48 22v20M8 26v12M56 26v12',
  bodyweight: 'M32 12a5 5 0 1 0 0.1 0M32 22v16M22 28h20M32 38l-8 14M32 38l8 14',
  cardio: 'M12 46h40M16 46l6-22h20l4 22M24 24l-2-8M44 34h6',
};

/**
 * Studio render of the equipment. Uses the hosted thumbnail when one is set, otherwise the
 * bundled render of the procedural model (public/equipment/<id>.webp, see
 * scripts/render-thumbs.mjs), otherwise a pictogram.
 */
export function EquipmentThumb({
  item,
  className,
}: {
  item: Pick<Equipment, 'id' | 'name' | 'category' | 'thumbnailUrl'>;
  className?: string;
}) {
  const sources = [
    item.thumbnailUrl ? assetUrl(item.thumbnailUrl) : null,
    `/equipment/${item.id}.webp`,
  ].filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  const src = sources[idx];
  if (src) {
    return (
      <div
        className={`stage aspect-square w-full overflow-hidden rounded-inner ${className ?? ''}`}
      >
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setIdx((i) => i + 1)}
          className="h-full w-full object-contain p-1"
        />
      </div>
    );
  }
  return (
    <div
      className={`stage flex aspect-square w-full items-center justify-center rounded-inner ${className ?? ''}`}
      aria-hidden
    >
      <svg
        viewBox="0 0 64 64"
        className="h-1/2 w-1/2 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={PICTO[item.category]} />
      </svg>
    </div>
  );
}
