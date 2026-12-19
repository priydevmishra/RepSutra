import { useState } from 'react';
import { logWeight } from '../../lib/logs.ts';
import { keys, queryClient, useBody, useMe } from '../../lib/queries.ts';
import { useSync } from '../../lib/sync.ts';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { LineChart } from '../../ui/charts/LineChart.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { NumberStepper } from '../../ui/NumberStepper.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';

/** Trailing 7-day average for each point (by calendar time). */
export function trailingAverage(points: { x: number; y: number }[], days = 7) {
  return points.map((p) => {
    const win = points.filter((q) => q.x <= p.x && q.x > p.x - days * 86_400_000);
    return { x: p.x, y: Math.round((win.reduce((a, q) => a + q.y, 0) / win.length) * 10) / 10 };
  });
}

export function BodyTab() {
  const body = useBody();
  const me = useMe();
  const ops = useSync((s) => s.pendingOps);
  const [open, setOpen] = useState(false);
  const [kg, setKg] = useState(me.data?.weightKg ?? 70);

  const pending = ops
    .filter((o) => o.table === 'body_metrics' && o.op === 'upsert')
    .map((o) => ({ x: Date.parse(o.row.measured_at as string), y: Number(o.row.weight_kg) }));
  const points = [
    ...(body.data ?? []).map((b) => ({ x: Date.parse(b.measuredAt), y: b.weightKg })),
    ...pending,
  ].sort((a, b) => a.x - b.x);
  const avg = trailingAverage(points);
  const last = points.at(-1);

  return (
    <div className="flex flex-col gap-4">
      {points.length ? (
        <Card>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-body font-semibold">Weight</h2>
            <span className="num text-body">
              {last!.y} kg{' '}
              <span className="text-caption text-muted">· 7-day avg {avg.at(-1)!.y} kg</span>
            </span>
          </div>
          <LineChart points={points} line={avg} label="Weight over time" unit=" kg" />
        </Card>
      ) : (
        <EmptyState text="Log your weight to see the trend." />
      )}
      <Button full variant="secondary" onClick={() => setOpen(true)}>
        + Log weight
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Log weight">
        <div className="mb-4 flex justify-center">
          <NumberStepper
            label="Weight"
            unit="kg"
            step={0.1}
            min={25}
            max={300}
            value={kg}
            onChange={setKg}
          />
        </div>
        <Button
          full
          onClick={async () => {
            await logWeight(kg);
            setOpen(false);
            toast('Saved');
            void queryClient.invalidateQueries({ queryKey: keys.me });
          }}
        >
          Save
        </Button>
      </Sheet>
    </div>
  );
}
