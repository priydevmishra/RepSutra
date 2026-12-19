import { useLocation } from 'wouter';
import { useReports } from '../../lib/queries.ts';
import { Card } from '../../ui/Card.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { reportRange } from './report.ts';

export function ReportsTab() {
  const r = useReports();
  const [, navigate] = useLocation();
  if (r.isLoading) return <Skeleton className="h-32" />;
  if (!r.data?.length)
    return <EmptyState text="Your first weekly report arrives on Sunday evening." />;
  return (
    <Card>
      <ul className="divide-y divide-line">
        {r.data.map((x) => (
          <li key={x.weekStart}>
            <ListRow
              title={reportRange(x.weekStart)}
              subtitle={`${x.stats.training?.workouts_done ?? 0} workouts${
                x.stats.sleep?.avg_hours != null ? ` · sleep ${x.stats.sleep.avg_hours} h` : ''
              }`}
              chevron
              onClick={() => navigate(`/progress/report/${x.weekStart}`)}
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}
