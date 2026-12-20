import { CircleUser, Download, FileText } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { displayKcal } from '@repsutra/shared';
import { fmtDuration, fmtInt } from '../../lib/format.ts';
import { useMe, useReports, useToday } from '../../lib/queries.ts';
import { reportRange } from '../progress/report.ts';
import { reportSeen } from '../progress/seen.ts';
import { checkForUpdate } from '../../lib/update.ts';
import { BottomNav } from '../../ui/BottomNav.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { prefetchLastSets, useStartWorkout } from '../workout/start.ts';
import { useWorkout } from '../workout/store.ts';
import { useSync } from '../../lib/sync.ts';
import { NutritionCard, SleepCard, TimelineCard, WaterCard } from './Cards.tsx';
import { withPending } from './dayView.ts';

export function TodayScreen() {
  const today = useToday();
  const me = useMe();
  const [, navigate] = useLocation();
  const active = useWorkout((s) => s.active);
  const start = useStartWorkout();
  const update = useQuery({
    queryKey: ['update'],
    queryFn: () => checkForUpdate(),
    staleTime: Infinity,
  });

  const t = today.data;
  const template = t?.template;
  const isRest = !template || template.isRestDay || template.exercises.length === 0;
  const summary = useWorkout((s) => s.summary);
  const isToday = (ms: number) => new Date(ms).toDateString() === new Date().toDateString();
  const serverDone = t?.sessions.find(
    (s) => s.status === 'done' && isToday(Date.parse(s.startedAt)),
  );
  const doneSession = serverDone
    ? { minutes: serverDone.activeMinutes ?? 0, kcal: serverDone.kcalBurned ?? 0 }
    : summary && isToday(summary.finishedAt)
      ? { minutes: summary.durationSec / 60, kcal: summary.kcal }
      : null;

  useEffect(() => {
    if (t?.template && navigator.onLine)
      void prefetchLastSets(t.template.exercises.map((e) => e.exerciseId));
  }, [t?.template]);

  return (
    <>
      <TopBar
        title={new Intl.DateTimeFormat('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(new Date())}
        action={
          <Link
            href="/settings"
            aria-label="Settings"
            className="-mr-2 flex h-12 w-12 items-center justify-center text-muted"
          >
            <CircleUser size={24} strokeWidth={1.75} />
          </Link>
        }
      />
      <Screen nav>
        {update.data && (
          <a
            href={update.data.apkUrl}
            target="_blank"
            rel="noreferrer"
            className="mb-4 flex min-h-12 items-center gap-2 rounded-card border border-line bg-card shadow-card px-4 text-body"
          >
            <Download size={20} strokeWidth={1.75} className="text-accent" aria-hidden />
            <span className="flex-1">Update available · {update.data.versionName}</span>
          </a>
        )}

        <ReportReady />

        {today.isPending ? (
          <Skeleton lines={2} />
        ) : !t ? (
          <EmptyState
            text="Couldn't load today. Check your connection."
            action="Try again"
            onAction={() => today.refetch()}
          />
        ) : (
          <Card>
            {active ? (
              <>
                <p className="text-caption text-muted">In progress</p>
                <h2 className="mb-4 text-title font-semibold">{active.title}</h2>
                <Button full onClick={() => navigate(`/workout/${active.sessionId}`)}>
                  Resume workout
                </Button>
              </>
            ) : doneSession ? (
              <>
                <p className="text-caption text-muted">Done today</p>
                <h2 className="mb-2 text-title font-semibold">{template?.name ?? 'Workout'}</h2>
                <p className="num text-body text-muted">
                  {fmtDuration(doneSession.minutes * 60)} · {fmtInt(displayKcal(doneSession.kcal))}{' '}
                  kcal <span className="text-caption">est.</span>
                </p>
              </>
            ) : isRest ? (
              <>
                <h2 className="text-title font-semibold">Rest day</h2>
                <p className="mb-4 text-body text-muted">A light 20–30 min walk helps recovery.</p>
                <Link href="/plan" className="text-caption font-semibold text-accent">
                  Edit plan
                </Link>
              </>
            ) : (
              <>
                <p className="text-caption text-muted">Today</p>
                <h2 className="text-title font-semibold">{template!.name}</h2>
                <p className="num mb-4 text-body text-muted">
                  {template!.exercises.length} exercises · ~{me.data?.profile.gymDurationMin ?? 60}{' '}
                  min
                </p>
                <Button
                  full
                  disabled={start.isPending}
                  onClick={() =>
                    start.mutate({
                      template: template!,
                      exercises: t.exercises,
                      gymId: t.gymId,
                      bodyWeightKg: me.data?.weightKg ?? null,
                    })
                  }
                >
                  Start workout
                </Button>
                <Link
                  href="/session"
                  className="mt-3 flex min-h-11 items-center justify-center text-caption font-semibold text-accent"
                >
                  See machines and how-to demos
                </Link>
              </>
            )}
          </Card>
        )}
        {t && me.data && (
          <DayCards
            t={t}
            tz={me.data.profile.timezone}
            usualWake={me.data.profile.wakeTime}
            usualSleep={me.data.profile.sleepTime}
            onFood={() => navigate('/food')}
          />
        )}
      </Screen>
      <BottomNav />
    </>
  );
}

function DayCards(p: {
  t: NonNullable<ReturnType<typeof useToday>['data']>;
  tz: string;
  usualWake: string;
  usualSleep: string;
  onFood: () => void;
}) {
  const ops = useSync((s) => s.pendingOps);
  const totals = withPending(p.t.totals, ops, p.tz, p.t.date);
  return (
    <div className="mt-4 flex flex-col gap-4">
      <TimelineCard timeline={p.t.timeline} now={new Date()} />
      <NutritionCard totals={totals} targets={p.t.targets} onOpen={p.onFood} />
      {p.t.targets && (
        <WaterCard
          totalMl={totals.waterMl}
          targetMl={p.t.targets.waterMl}
          timeline={p.t.timeline}
        />
      )}
      <SleepCard
        sleep={p.t.sleep}
        tz={p.tz}
        usualWake={p.usualWake}
        usualSleep={p.usualSleep}
        date={p.t.date}
      />
      {p.t.steps != null && (
        <Card className="flex items-center justify-between">
          <span className="text-body">Steps today</span>
          <span className="num text-title font-semibold">{fmtInt(p.t.steps)}</span>
        </Card>
      )}
    </div>
  );
}

/** "Weekly report ready" until the user opens it (§15.3); also one local notification. */
function ReportReady() {
  const reports = useReports();
  const [, navigate] = useLocation();
  const latest = reports.data?.[0];
  const unseen = !!latest && latest.weekStart > reportSeen();
  useEffect(() => {
    if (!unseen || !latest) return;
    const k = `repsutra-report-notified-${latest.weekStart}`;
    if (localStorage.getItem(k)) return;
    localStorage.setItem(k, '1');
    void import('../../lib/notifications.ts').then((n) =>
      n.notifyOnce(
        'weekly_report',
        latest.weekStart,
        'Weekly report ready',
        reportRange(latest.weekStart),
      ),
    );
  }, [unseen, latest?.weekStart]);
  if (!unseen || !latest) return null;
  return (
    <button
      type="button"
      onClick={() => navigate(`/progress/report/${latest.weekStart}`)}
      className="mb-4 flex min-h-12 w-full items-center gap-2 rounded-card border border-line bg-card shadow-card px-4 text-left text-body"
    >
      <FileText size={20} strokeWidth={1.75} className="text-accent" aria-hidden />
      <span className="flex-1">Weekly report ready · {reportRange(latest.weekStart)}</span>
    </button>
  );
}
