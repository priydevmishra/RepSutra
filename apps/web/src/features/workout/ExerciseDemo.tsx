import { lazy, Suspense } from 'react';
import { Dumbbell } from 'lucide-react';
import { assetUrl } from '../../lib/env.ts';
import { cap } from '../../lib/format.ts';

const HumanDemo3D = lazy(() => import('../session/HumanDemo3D.tsx'));

/**
 * Exercise demo. With two frames it alternates them (CSS steps, near-zero cost). Without
 * frames it shows the animated 3D figure (lazy chunk, one WebGL canvas), with the neutral
 * placeholder while it loads or if WebGL is unavailable.
 */
export function ExerciseDemo({
  exerciseId,
  frames,
  muscle,
  name,
  interactive = false,
  primary,
  secondary,
}: {
  exerciseId: string;
  frames: string[];
  muscle?: string;
  /** Used to pick a movement for custom exercises. */
  name?: string;
  /** Allow drag-to-orbit and show the play/pause button. */
  interactive?: boolean;
  /** Exercise muscle lists, for the red highlight on custom exercises. */
  primary?: string[];
  secondary?: string[];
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
  const placeholder = (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted"
      data-exercise={exerciseId}
    >
      <Dumbbell size={40} strokeWidth={1.5} aria-hidden />
      {muscle && <span className="text-caption">{cap(muscle)}</span>}
    </div>
  );
  return (
    <Suspense fallback={placeholder}>
      <HumanDemo3D
        exerciseId={exerciseId}
        name={name}
        interactive={interactive}
        primary={primary}
        secondary={secondary}
        fallback={placeholder}
      />
    </Suspense>
  );
}
