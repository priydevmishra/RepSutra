import { Trophy } from 'lucide-react';
import { useLocation } from 'wouter';
import { fmtDuration, fmtInt, fmtKg } from '../../lib/format.ts';
import { queryClient, keys } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { useWorkout } from './store.ts';

export function SummaryScreen() {
  const [, navigate] = useLocation();
  const s = useWorkout((x) => x.summary);
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: keys.today });
    navigate('/', { replace: true });
  };
  if (!s) {
    navigate('/', { replace: true });
    return null;
  }
  const stats = [
    ['Duration', fmtDuration(s.durationSec)],
    ['Sets', String(s.sets)],
    ['Volume', `${fmtInt(s.volumeKg)} kg`],
    ['Calories', `${fmtInt(s.kcal)} kcal est.`],
  ];
  return (
    <Screen
      footer={
        <Button full onClick={done}>
          Done
        </Button>
      }
    >
      <div className="safe-top pt-8">
        <h1 className="text-big font-semibold">Done!</h1>
        <p className="mb-6 text-muted">{s.title}</p>
        <div className="grid grid-cols-2 gap-3">
          {stats.map(([k, v]) => (
            <Card key={k}>
              <p className="text-caption text-muted">{k}</p>
              <p className="num text-title font-semibold">{v}</p>
            </Card>
          ))}
        </div>
        {s.prs.length > 0 && (
          <Card className="mt-4">
            <h2 className="mb-2 flex items-center gap-2 text-body font-semibold">
              <Trophy size={20} strokeWidth={1.75} className="text-accent" aria-hidden /> New
              records
            </h2>
            <ul className="text-body">
              {s.prs.map((p) => (
                <li key={p.exerciseId} className="num flex justify-between py-1">
                  <span>{p.name}</span>
                  <span className="text-muted">
                    {fmtKg(p.weightKg)} × {p.reps}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </Screen>
  );
}
