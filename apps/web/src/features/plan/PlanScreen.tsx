import { MoreVertical } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import type { Gym } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { WEEKDAYS_LONG } from '../../lib/format.ts';
import { activeGym, keys, queryClient, useGyms, usePlan, useSplits } from '../../lib/queries.ts';
import { BottomNav } from '../../ui/BottomNav.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { toast } from '../../ui/Toast.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { CustomExerciseSheet } from './CustomExerciseSheet.tsx';
import { ShareSplitSheet } from './ShareSplitSheet.tsx';

export function PlanScreen() {
  const [, navigate] = useLocation();
  const gyms = useGyms();
  const gym = activeGym(gyms.data);
  const plan = usePlan(gym?.id);
  const splits = useSplits();
  const [menu, setMenu] = useState(false);
  const [starter, setStarter] = useState(false);
  const [custom, setCustom] = useState(false);
  const [sharing, setSharing] = useState<'share' | 'import' | null>(null);

  const switchGym = useMutation({
    mutationFn: (g: Gym) =>
      api(`/gyms/${g.id}`, {
        method: 'PUT',
        body: { name: g.name, equipmentIds: g.equipmentIds, isActive: true },
      }),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (e) => toast((e as Error).message),
  });

  const apply = useMutation({
    mutationFn: (splitId: string) =>
      api('/plan/apply-starter', { method: 'POST', body: { gymId: gym!.id, splitId } }),
    onSuccess: () => {
      setStarter(false);
      void queryClient.invalidateQueries({ queryKey: keys.plan(gym?.id) });
      void queryClient.invalidateQueries({ queryKey: keys.today });
      toast('Plan updated');
    },
    onError: (e) => toast((e as Error).message),
  });

  return (
    <>
      <TopBar
        title="Plan"
        action={
          <button
            type="button"
            aria-label="More"
            className="-mr-2 flex h-12 w-12 items-center justify-center"
            onClick={() => setMenu(true)}
          >
            <MoreVertical size={20} strokeWidth={1.75} />
          </button>
        }
      />
      <Screen nav>
        {(gyms.data?.length ?? 0) > 1 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {gyms.data!.map((g) => (
              <Chip
                key={g.id}
                selected={g.id === gym?.id}
                onClick={() => g.id !== gym?.id && switchGym.mutate(g)}
              >
                {g.name}
              </Chip>
            ))}
          </div>
        )}
        {!gym && !gyms.isPending ? (
          <EmptyState
            text="Add your gym first."
            action="Add gym"
            onAction={() => navigate('/equipment')}
          />
        ) : plan.isPending ? (
          <Skeleton lines={7} />
        ) : (
          <ul className="divide-y divide-line rounded-card border border-line bg-card shadow-card px-4">
            {(plan.data ?? []).map((t) => (
              <li key={t.id}>
                <ListRow
                  title={WEEKDAYS_LONG[t.isoWeekday - 1]}
                  subtitle={t.isRestDay ? 'Rest' : t.name || 'Custom'}
                  trailing={t.isRestDay ? '' : `${t.exercises.length}`}
                  chevron
                  onClick={() => navigate(`/plan/${t.isoWeekday}`)}
                />
              </li>
            ))}
          </ul>
        )}
      </Screen>
      <BottomNav />

      <Sheet open={menu} onClose={() => setMenu(false)} title="Plan options">
        <ListRow
          title="Change starter split"
          chevron
          onClick={() => (setMenu(false), setStarter(true))}
        />
        {gym && (
          <>
            <ListRow
              title="Share split"
              chevron
              onClick={() => (setMenu(false), setSharing('share'))}
            />
            <ListRow
              title="Import split"
              chevron
              onClick={() => (setMenu(false), setSharing('import'))}
            />
          </>
        )}
        <ListRow
          title="Create custom exercise"
          chevron
          onClick={() => (setMenu(false), setCustom(true))}
        />
        <ListRow
          title="Gyms and equipment"
          chevron
          onClick={() => (setMenu(false), navigate('/equipment'))}
        />
      </Sheet>

      <Sheet open={starter} onClose={() => setStarter(false)} title="Change starter split">
        <p className="mb-3 text-caption text-muted">This replaces all 7 days for {gym?.name}.</p>
        <ul className="divide-y divide-line">
          {(splits.data ?? []).map((s) => (
            <li key={s.id}>
              <ListRow
                title={s.name}
                chevron
                onClick={() => !apply.isPending && apply.mutate(s.id)}
              />
            </li>
          ))}
        </ul>
      </Sheet>

      <CustomExerciseSheet open={custom} onClose={() => setCustom(false)} />
      {gym && (
        <ShareSplitSheet
          open={!!sharing}
          mode={sharing ?? 'share'}
          gymId={gym.id}
          gymName={gym.name}
          onClose={() => setSharing(null)}
        />
      )}
    </>
  );
}
