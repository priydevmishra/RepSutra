import { useEffect, useState } from 'react';
import { fmtDuration } from '../../lib/format.ts';
import { vibrate } from '../../lib/native.ts';
import { Button } from '../../ui/Button.tsx';
import { ProgressRing } from '../../ui/ProgressRing.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useWorkout } from './store.ts';

export function RestSheet() {
  const rest = useWorkout((s) => s.active?.rest ?? null);
  const adjust = useWorkout((s) => s.adjustRest);
  const skip = useWorkout((s) => s.skipRest);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [rest]);

  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (rest && left === 0) {
      void vibrate();
      skip();
    }
  }, [rest, left, skip]);

  return (
    <Sheet open={!!rest} onClose={skip} title="Rest">
      {rest && (
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <ProgressRing
              value={left / rest.total}
              size={180}
              stroke={8}
              label={`${left} seconds left`}
            />
            <span
              className="num absolute inset-0 flex items-center justify-center text-big font-semibold"
              aria-live="polite"
            >
              {fmtDuration(left)}
            </span>
          </div>
          <p className="text-body text-muted">{rest.label}</p>
          <div className="flex w-full gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => adjust(-15)}>
              −15 s
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => adjust(15)}>
              +15 s
            </Button>
          </div>
          <Button full onClick={skip}>
            Skip
          </Button>
        </div>
      )}
    </Sheet>
  );
}
