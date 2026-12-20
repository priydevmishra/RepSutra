import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../../lib/api.ts';
import { keys, queryClient, type Me } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';

const field = 'h-12 w-full rounded-btn border border-line-strong bg-card px-3';

/** Profile, body stats, goal and a manual calorie override. */
export function ProfileSheet({
  me,
  open,
  onClose,
}: {
  me: Me;
  open: boolean;
  onClose: () => void;
}) {
  const p = me.profile;
  const [f, setF] = useState({
    displayName: p.displayName,
    birthYear: String(p.birthYear ?? ''),
    heightCm: String(p.heightCm ?? ''),
    goal: p.goal,
    activityLevel: p.activityLevel,
    dietType: p.dietType,
    kcalOverride: p.kcalOverride ? String(p.kcalOverride) : '',
    sleepTargetHours: String(p.sleepTargetHours),
  });
  const save = useMutation({
    mutationFn: () =>
      api('/me', {
        method: 'PUT',
        body: {
          displayName: f.displayName.trim(),
          ...(f.birthYear ? { birthYear: Number(f.birthYear) } : {}),
          ...(f.heightCm ? { heightCm: Number(f.heightCm) } : {}),
          goal: f.goal,
          activityLevel: f.activityLevel,
          dietType: f.dietType,
          kcalOverride: f.kcalOverride ? Number(f.kcalOverride) : null,
          sleepTargetHours: Number(f.sleepTargetHours) || 8,
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.me });
      void queryClient.invalidateQueries({ queryKey: keys.today });
      toast('Saved');
      onClose();
    },
    onError: (e) => toast((e as Error).message),
  });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const chips = <K extends 'goal' | 'activityLevel' | 'dietType'>(
    k: K,
    opts: [string, string][],
  ) => (
    <div className="flex flex-wrap gap-2">
      {opts.map(([v, l]) => (
        <Chip key={v} selected={f[k] === v} onClick={() => set(k, v)}>
          {l}
        </Chip>
      ))}
    </div>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Profile and goal">
      <div className="flex max-h-[75dvh] flex-col gap-3 overflow-y-auto">
        <label>
          <span className="text-caption text-muted">Name</span>
          <input
            className={field}
            value={f.displayName}
            onChange={(e) => set('displayName', e.target.value)}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="text-caption text-muted">Birth year</span>
            <input
              className={field}
              inputMode="numeric"
              value={f.birthYear}
              onChange={(e) => set('birthYear', e.target.value)}
            />
          </label>
          <label>
            <span className="text-caption text-muted">Height (cm)</span>
            <input
              className={field}
              inputMode="decimal"
              value={f.heightCm}
              onChange={(e) => set('heightCm', e.target.value)}
            />
          </label>
        </div>
        {chips('goal', [
          ['cut', 'Lose fat'],
          ['maintain', 'Maintain'],
          ['bulk', 'Build muscle'],
        ])}
        {chips('activityLevel', [
          ['sedentary', 'Mostly sitting'],
          ['light', 'Lightly active'],
          ['moderate', 'Active'],
          ['very', 'Very active'],
        ])}
        {chips('dietType', [
          ['veg', 'Vegetarian'],
          ['egg', 'Veg + egg'],
          ['nonveg', 'Non-veg'],
        ])}
        <label>
          <span className="text-caption text-muted">
            Calorie target override (blank = calculated, never below your BMR)
          </span>
          <input
            className={field}
            inputMode="numeric"
            value={f.kcalOverride}
            onChange={(e) => set('kcalOverride', e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <label>
          <span className="text-caption text-muted">Sleep target (hours)</span>
          <input
            className={field}
            inputMode="decimal"
            value={f.sleepTargetHours}
            onChange={(e) => set('sleepTargetHours', e.target.value)}
          />
        </label>
        <p className="text-caption text-muted">
          Calorie and macro numbers are estimates, not medical advice.
        </p>
        <Button full disabled={save.isPending} onClick={() => save.mutate()}>
          Save
        </Button>
      </div>
    </Sheet>
  );
}
