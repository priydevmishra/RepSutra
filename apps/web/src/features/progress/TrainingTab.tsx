import { cap, fmtInt, fmtKg } from '../../lib/format.ts';
import { useTraining } from '../../lib/queries.ts';
import { Card } from '../../ui/Card.tsx';
import { BarChart } from '../../ui/charts/BarChart.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';

const shortDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function TrainingTab() {
  const t = useTraining();
  if (t.isLoading) return <Skeleton className="h-48" />;
  const d = t.data;
  if (!d || (!d.volume.length && !d.workoutsPerWeek.some((w) => w.count)))
    return <EmptyState text="Finish a workout to see your training here." />;
  const vol = d.volume.slice(0, 8);
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <h2 className="mb-1 text-body font-semibold">Volume this week</h2>
        <p className="mb-2 text-caption text-muted">kg × reps per muscle · thin bar = last week</p>
        <BarChart
          label="Weekly volume per muscle group"
          labels={vol.map((v) => cap(v.muscle).slice(0, 5))}
          values={vol.map((v) => v.thisWeek)}
          previous={vol.map((v) => v.lastWeek)}
          unit="kg"
        />
      </Card>
      <Card>
        <h2 className="mb-2 text-body font-semibold">Workouts per week</h2>
        <BarChart
          label="Workouts per week"
          labels={d.workoutsPerWeek.map((w) => shortDate(w.weekStart))}
          values={d.workoutsPerWeek.map((w) => w.count)}
        />
      </Card>
      <Card>
        <h2 className="text-body font-semibold">Personal records</h2>
        {d.prs.length ? (
          <ul className="divide-y divide-line">
            {d.prs.map((p) => (
              <li key={`${p.exerciseId}-${p.date}`}>
                <ListRow
                  title={p.name}
                  subtitle={shortDate(p.date)}
                  trailing={`${fmtKg(p.weightKg)} × ${fmtInt(p.reps)}`}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-2 text-caption text-muted">New records show up here.</p>
        )}
      </Card>
    </div>
  );
}
