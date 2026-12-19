import { useState } from 'react';
import type { Equipment } from '@repsutra/shared';
import { assetUrl } from '../../lib/env.ts';

/** Simple line pictograms per category until real renders exist. */
const PICTO: Record<Equipment['category'], string> = {
  machine: 'M14 50h36M18 50V18h8v32M26 26h16l4 10H30M42 18v8',
  free_weight: 'M12 32h40M16 22v20M48 22v20M8 26v12M56 26v12',
  bodyweight: 'M32 12a5 5 0 1 0 0.1 0M32 22v16M22 28h20M32 38l-8 14M32 38l8 14',
  cardio: 'M12 46h40M16 46l6-22h20l4 22M24 24l-2-8M44 34h6',
};

export function EquipmentThumb({
  item,
  className,
}: {
  item: Pick<Equipment, 'name' | 'category' | 'thumbnailUrl'>;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (item.thumbnailUrl && !failed) {
    return (
      <img
        src={assetUrl(item.thumbnailUrl)}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`aspect-square w-full rounded-[8px] bg-surface object-contain ${className ?? ''}`}
      />
    );
  }
  return (
    <div
      className={`flex aspect-square w-full items-center justify-center rounded-[8px] bg-surface ${className ?? ''}`}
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
