import { Suspense, useEffect } from 'react';
import { Redirect, Route, Switch, useLocation } from 'wouter';
import { lazyNamed } from './lib/lazy.ts';
import { TodayScreen } from './features/today/TodayScreen.tsx';
import { useWorkout } from './features/workout/store.ts';
import { Skeleton } from './ui/Skeleton.tsx';
import { NotificationSync } from './features/settings/NotificationSync.tsx';
import { HealthSync } from './features/settings/HealthSync.tsx';

const PlanScreen = lazyNamed(() => import('./features/plan/PlanScreen.tsx'), 'PlanScreen');
const DayEditor = lazyNamed(() => import('./features/plan/DayEditor.tsx'), 'DayEditor');
const EquipmentScreen = lazyNamed(
  () => import('./features/equipment/EquipmentScreen.tsx'),
  'EquipmentScreen',
);
const SessionScreen = lazyNamed(
  () => import('./features/session/SessionScreen.tsx'),
  'SessionScreen',
);
const WorkoutScreen = lazyNamed(
  () => import('./features/workout/WorkoutScreen.tsx'),
  'WorkoutScreen',
);
const SummaryScreen = lazyNamed(
  () => import('./features/workout/SummaryScreen.tsx'),
  'SummaryScreen',
);
const SettingsScreen = lazyNamed(
  () => import('./features/settings/SettingsScreen.tsx'),
  'SettingsScreen',
);
const FoodScreen = lazyNamed(() => import('./features/food/ai.tsx'), 'FoodWithAi');
const ProgressScreen = lazyNamed(
  () => import('./features/progress/ProgressScreen.tsx'),
  'ProgressScreen',
);
const ReportScreen = lazyNamed(
  () => import('./features/progress/ReportScreen.tsx'),
  'ReportScreen',
);

export function AppRoutes() {
  const active = useWorkout((s) => s.active);
  const [loc, navigate] = useLocation();

  // Cold start mid-workout: go straight back to the player.
  useEffect(() => {
    if (active && !loc.startsWith('/workout'))
      navigate(`/workout/${active.sessionId}`, { replace: true });
  }, []);

  return (
    <Suspense fallback={<Skeleton className="p-4" />}>
      <NotificationSync />
      <HealthSync />
      <Switch>
        <Route path="/" component={TodayScreen} />
        <Route path="/plan" component={PlanScreen} />
        <Route path="/plan/:weekday">{(p) => <DayEditor weekday={Number(p.weekday)} />}</Route>
        <Route path="/equipment" component={EquipmentScreen} />
        <Route path="/session" component={SessionScreen} />
        <Route path="/workout/done" component={SummaryScreen} />
        <Route path="/workout/:sessionId" component={WorkoutScreen} />
        <Route path="/food">{() => <FoodScreen />}</Route>
        <Route path="/progress" component={ProgressScreen} />
        <Route path="/progress/report/:week">{(p) => <ReportScreen weekStart={p.week} />}</Route>
        <Route path="/settings" component={SettingsScreen} />
        <Route>
          <Redirect to="/" />
        </Route>
      </Switch>
    </Suspense>
  );
}
