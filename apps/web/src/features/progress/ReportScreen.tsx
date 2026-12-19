import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw, Share2 } from 'lucide-react';
import { useLocation } from 'wouter';
import { APP_NAME } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { cap } from '../../lib/format.ts';
import type { WeeklyReport } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { BarChart } from '../../ui/charts/BarChart.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { toast } from '../../ui/Toast.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { markReportSeen } from './seen.ts';
import { reportRange, reportSections, reportText } from './report.ts';

/** value / target as a thin bar; nothing when there is no target. */
function Meter({ value, target }: { value: number | null; target: number | null }) {
  if (value === null || !target) return null;
  const pct = Math.max(0, Math.min(1, value / target));
  return (
    <div className="mt-2 h-1.5 rounded-full bg-surface" aria-hidden>
      <div className="h-1.5 rounded-full bg-accent" style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

async function share(r: WeeklyReport) {
  const text = reportText(r, APP_NAME);
  // Text share (see DECISIONS.md): no image rendering dependency.
  if (navigator.share) {
    try {
      await navigator.share({ title: `${APP_NAME} weekly report`, text });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  await navigator.clipboard?.writeText(text);
  toast('Report copied');
}

export function ReportScreen({ weekStart }: { weekStart: string }) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['report', weekStart],
    queryFn: () => api<WeeklyReport>(`/reports/${weekStart}`),
    initialData: () =>
      qc.getQueryData<WeeklyReport[]>(['reports'])?.find((r) => r.weekStart === weekStart),
  });
  useEffect(() => {
    if (q.data) markReportSeen(weekStart);
  }, [q.data, weekStart]);

  const regenerate = async () => {
    try {
      const r = await api<WeeklyReport>(`/reports/${weekStart}/regenerate`, { method: 'POST' });
      qc.setQueryData(['report', weekStart], r);
      void qc.invalidateQueries({ queryKey: ['reports'] });
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const r = q.data;
  const s = r?.stats ?? {};
  const vol = Object.entries((s.training?.volume_by_muscle ?? {}) as Record<string, number>)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const prev = (s.training?.volume_by_muscle_prev ?? {}) as Record<string, number>;
  const meters: Record<string, [number | null, number | null]> = {
    Nutrition: [s.nutrition?.avg_kcal ?? null, s.nutrition?.target_kcal ?? null],
    Water: [s.water?.avg_ml ?? null, s.water?.target_ml ?? null],
    Sleep: [s.sleep?.avg_hours ?? null, s.sleep?.target_hours ?? null],
  };

  return (
    <>
      <TopBar
        title={r ? reportRange(r.weekStart) : 'Weekly report'}
        leading={
          <button
            type="button"
            aria-label="Back"
            className="-ml-3 flex h-12 w-12 items-center justify-center"
            onClick={() => navigate('/progress')}
          >
            <ArrowLeft size={20} strokeWidth={1.75} />
          </button>
        }
        action={
          r && (
            <button
              type="button"
              aria-label="Refresh report"
              className="flex h-12 w-12 items-center justify-center text-muted"
              onClick={regenerate}
            >
              <RefreshCw size={20} strokeWidth={1.75} />
            </button>
          )
        }
      />
      <Screen
        footer={
          r && (
            <Button full onClick={() => void share(r)}>
              <Share2 size={18} strokeWidth={1.75} aria-hidden /> Share
            </Button>
          )
        }
      >
        {q.isLoading ? (
          <Skeleton className="h-64" />
        ) : !r ? (
          <EmptyState text="This report is not available." />
        ) : (
          <div className="flex flex-col gap-3">
            {reportSections(s).map((sec) => (
              <Card key={sec.title}>
                <h2 className="mb-2 text-body font-semibold">{sec.title}</h2>
                {sec.title === 'Training' && vol.length > 0 && (
                  <BarChart
                    label="Volume per muscle, this week and last"
                    labels={vol.map(([m]) => cap(m).slice(0, 5))}
                    values={vol.map(([, v]) => v)}
                    previous={vol.map(([m]) => prev[m] ?? 0)}
                    unit="kg"
                  />
                )}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {sec.rows.map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-caption text-muted">{k}</dt>
                      <dd className="num text-right text-caption">{v}</dd>
                    </div>
                  ))}
                </dl>
                {meters[sec.title] && (
                  <Meter value={meters[sec.title]![0]} target={meters[sec.title]![1]} />
                )}
              </Card>
            ))}
            {r.aiSummary && (
              <Card>
                <h2 className="mb-1 text-body font-semibold">Wins</h2>
                <ul className="mb-3 list-disc pl-5 text-caption">
                  {r.aiSummary.wins.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
                <h2 className="mb-1 text-body font-semibold">Focus next week</h2>
                <ul className="list-disc pl-5 text-caption">
                  {r.aiSummary.focus.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}
      </Screen>
    </>
  );
}
