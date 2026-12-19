import { Dumbbell } from 'lucide-react';
import { assetUrl } from '../../lib/env.ts';
import { cap } from '../../lib/format.ts';

/**
 * Exercise demo. With two frames it alternates them (CSS steps, near-zero cost).
 * Without frames it shows a neutral placeholder. Keep the `exerciseId` prop: phase 5 can swap
 * in 3D animated characters behind the same seam.
 */
export function ExerciseDemo({
  exerciseId,
  frames,
  muscle,
}: {
  exerciseId: string;
  frames: string[];
  muscle?: string;
}) {
  if (frames.length >= 2) {
    return (
      <div className="relative h-full w-full" data-exercise={exerciseId}>
        <img
          src={assetUrl(frames[1]!)}
          alt=""
          className="absolute inset-0 h-full w-full object-contain"
        />
        <img
          src={assetUrl(frames[0]!)}
          alt=""
          className="demo-frames absolute inset-0 h-full w-full object-contain"
        />
      </div>
    );
  }
  if (frames.length === 1)
    return (
      <img
        src={assetUrl(frames[0]!)}
        alt=""
        className="h-full w-full object-contain"
        data-exercise={exerciseId}
      />
    );
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted"
      data-exercise={exerciseId}
    >
      <Dumbbell size={40} strokeWidth={1.5} aria-hidden />
      {muscle && <span className="text-caption">{cap(muscle)}</span>}
    </div>
  );
}
