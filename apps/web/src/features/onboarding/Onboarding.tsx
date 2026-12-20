import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { DEFAULT_TIMEZONE, dayName, type Split } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { WEEKDAYS } from '../../lib/format.ts';
import {
  DEFAULT_PREFS,
  requestPermission,
  savePrefs,
  type ReminderPrefs,
} from '../../lib/notifications.ts';
import { queryClient, useSplits } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { Screen } from '../../ui/Screen.tsx';
import { toast } from '../../ui/Toast.tsx';
import { EquipmentPicker, PRESETS } from '../equipment/EquipmentPicker.tsx';

type Sex = 'male' | 'female' | 'unspecified';

interface Form {
  displayName: string;
  sex: Sex;
  birthYear: string;
  heightCm: string;
  weightKg: string;
  goal: 'cut' | 'maintain' | 'bulk';
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'very';
  dietType: 'veg' | 'egg' | 'nonveg';
  wakeTime: string;
  sleepTime: string;
  gymTime: string;
  gymDurationMin: string;
  timezone: string;
  gymName: string;
  equipment: Set<string>;
  splitId: string;
  prefs: ReminderPrefs;
}

const STEPS = ['About you', 'Your goal', 'Your day', 'Your gym', 'Your split', 'Reminders'];
const SUBTITLES = [
  'A few basics so your calorie and protein targets fit you.',
  'Pick what you are training for. You can change it any time.',
  'Your rhythm decides when we nudge you to train, eat and rest.',
  "Tell us what's on the floor. We'll only plan what you can do.",
  'Choose how your week is structured. Every day stays editable.',
  'Gentle, well-timed nudges. Turn off anything you don’t need.',
];
const ACTIVITY = [
  { v: 'sedentary', l: 'Mostly sitting', d: 'Desk job, little walking' },
  { v: 'light', l: 'Lightly active', d: 'Some walking, 1–3 workouts a week' },
  { v: 'moderate', l: 'Active', d: 'On your feet often, 3–5 workouts a week' },
  { v: 'very', l: 'Very active', d: 'Physical job or 6–7 hard workouts a week' },
] as const;

const field = 'h-12 w-full rounded-btn border border-line-strong bg-card px-3 text-body';

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-caption text-muted">{text}</span>
      {children}
    </label>
  );
}

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Form>({
    displayName: '',
    sex: 'unspecified',
    birthYear: '',
    heightCm: '',
    weightKg: '',
    goal: 'maintain',
    activityLevel: 'moderate',
    dietType: 'veg',
    wakeTime: '06:30',
    sleepTime: '23:00',
    gymTime: '18:00',
    gymDurationMin: '60',
    timezone: DEFAULT_TIMEZONE,
    gymName: 'My gym',
    equipment: new Set(PRESETS.common),
    splitId: 'ppl',
    prefs: DEFAULT_PREFS,
  });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const splits = useSplits();

  const finish = useMutation({
    mutationFn: async () => {
      savePrefs(f.prefs);
      await api('/me', {
        method: 'PUT',
        body: {
          displayName: f.displayName.trim(),
          sex: f.sex,
          ...(f.birthYear ? { birthYear: Number(f.birthYear) } : {}),
          ...(f.heightCm ? { heightCm: Number(f.heightCm) } : {}),
          ...(f.weightKg ? { weightKg: Number(f.weightKg) } : {}),
          goal: f.goal,
          activityLevel: f.activityLevel,
          dietType: f.dietType,
          wakeTime: f.wakeTime,
          sleepTime: f.sleepTime,
          gymTime: f.gymTime || null,
          gymDurationMin: Number(f.gymDurationMin) || 60,
          timezone: f.timezone,
        },
      });
      const gyms = await api<{ id: string }[]>('/gyms');
      const gym =
        gyms[0] ??
        (await api<{ id: string }>('/gyms', {
          method: 'POST',
          body: {
            name: f.gymName.trim() || 'My gym',
            equipmentIds: [...f.equipment],
            isActive: true,
          },
        }));
      if (gyms[0])
        await api(`/gyms/${gym.id}`, {
          method: 'PUT',
          body: {
            name: f.gymName.trim() || 'My gym',
            equipmentIds: [...f.equipment],
            isActive: true,
          },
        });
      await api('/plan/apply-starter', {
        method: 'POST',
        body: { gymId: gym.id, splitId: f.splitId },
      });
      await api('/me', { method: 'PUT', body: { onboarded: true } });
      // Ask last, so a permission prompt that never answers can't hold up saving the profile.
      if (Object.values(f.prefs).some(Boolean)) await requestPermission();
    },
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (e) => toast((e as Error).message || 'Could not save. Check your connection.'),
  });

  const year = new Date().getFullYear();
  const valid = [
    f.displayName.trim().length > 0 &&
      Number(f.birthYear) >= 1930 &&
      Number(f.birthYear) <= year - 10 &&
      Number(f.heightCm) >= 100 &&
      Number(f.heightCm) <= 250 &&
      Number(f.weightKg) >= 25 &&
      Number(f.weightKg) <= 300,
    true,
    !!f.wakeTime && !!f.sleepTime,
    true,
    !!f.splitId,
    true,
  ][step];

  const last = step === STEPS.length - 1;
  const split = splits.data?.find((s) => s.id === f.splitId);

  return (
    <>
      <div className="safe-top glass sticky top-0 z-10 border-b border-line">
        <div className="mx-auto max-w-xl px-4 pt-3 pb-3">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-overline font-semibold text-accent uppercase">
              Step {step + 1} of {STEPS.length}
            </span>
            <span className="text-caption text-muted">{STEPS[step]}</span>
          </div>
          <div
            className="flex gap-1.5"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={step + 1}
          >
            {STEPS.map((s, i) => (
              <div
                key={s}
                className={cx(
                  'h-1 flex-1 rounded-full transition-colors duration-300',
                  i <= step ? 'bg-accent' : 'bg-surface',
                )}
              />
            ))}
          </div>
        </div>
      </div>
      <Screen
        footer={
          <div className="flex gap-3">
            {step > 0 && (
              <Button variant="secondary" className="flex-1" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            <Button
              className="flex-[2]"
              disabled={!valid || finish.isPending}
              onClick={() => (last ? finish.mutate() : setStep(step + 1))}
            >
              {last ? (finish.isPending ? 'Building your plan…' : 'Start training') : 'Continue'}
            </Button>
          </div>
        }
      >
        <header className="fade-in mb-6" key={step}>
          <h1 className="text-section font-bold">{STEPS[step]}</h1>
          <p className="mt-1.5 text-body text-muted">{SUBTITLES[step]}</p>
        </header>

        {step === 0 && (
          <div className="flex flex-col gap-4">
            <Label text="Name">
              <input
                className={field}
                value={f.displayName}
                onChange={(e) => set('displayName', e.target.value)}
                autoComplete="given-name"
              />
            </Label>
            <div>
              <span className="mb-1 block text-caption text-muted">
                Sex (for calorie estimates)
              </span>
              <div className="flex flex-wrap gap-2">
                {(['male', 'female', 'unspecified'] as const).map((s) => (
                  <Chip key={s} selected={f.sex === s} onClick={() => set('sex', s)}>
                    {s === 'unspecified' ? 'Prefer not to say' : s === 'male' ? 'Male' : 'Female'}
                  </Chip>
                ))}
              </div>
            </div>
            <Label text="Birth year">
              <input
                className={field}
                inputMode="numeric"
                value={f.birthYear}
                onChange={(e) => set('birthYear', e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="2002"
              />
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <Label text="Height (cm)">
                <input
                  className={field}
                  inputMode="decimal"
                  value={f.heightCm}
                  onChange={(e) => set('heightCm', e.target.value)}
                  placeholder="172"
                />
              </Label>
              <Label text="Weight (kg)">
                <input
                  className={field}
                  inputMode="decimal"
                  value={f.weightKg}
                  onChange={(e) => set('weightKg', e.target.value)}
                  placeholder="70"
                />
              </Label>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-2">
              {(['cut', 'maintain', 'bulk'] as const).map((g) => (
                <Chip key={g} selected={f.goal === g} onClick={() => set('goal', g)}>
                  {g === 'cut' ? 'Lose fat' : g === 'maintain' ? 'Maintain' : 'Build muscle'}
                </Chip>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-caption text-muted">Activity level</span>
              {ACTIVITY.map((a) => (
                <button
                  key={a.v}
                  type="button"
                  aria-pressed={f.activityLevel === a.v}
                  onClick={() => set('activityLevel', a.v)}
                  className={cx(
                    'pressable min-h-14 rounded-card border bg-card px-4 py-3 text-left shadow-card',
                    f.activityLevel === a.v ? 'border-accent ring-1 ring-accent' : 'border-line',
                  )}
                >
                  <span className="block font-semibold">{a.l}</span>
                  <span className="block text-caption text-muted">{a.d}</span>
                </button>
              ))}
            </div>
            <div>
              <span className="mb-1 block text-caption text-muted">Diet</span>
              <div className="flex flex-wrap gap-2">
                {(['veg', 'egg', 'nonveg'] as const).map((d) => (
                  <Chip key={d} selected={f.dietType === d} onClick={() => set('dietType', d)}>
                    {d === 'veg' ? 'Vegetarian' : d === 'egg' ? 'Veg + egg' : 'Non-veg'}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-2 gap-3">
            <Label text="Wake time">
              <input
                type="time"
                className={field}
                value={f.wakeTime}
                onChange={(e) => set('wakeTime', e.target.value)}
              />
            </Label>
            <Label text="Sleep time">
              <input
                type="time"
                className={field}
                value={f.sleepTime}
                onChange={(e) => set('sleepTime', e.target.value)}
              />
            </Label>
            <Label text="Gym time">
              <input
                type="time"
                className={field}
                value={f.gymTime}
                onChange={(e) => set('gymTime', e.target.value)}
              />
            </Label>
            <Label text="Session length (min)">
              <input
                className={field}
                inputMode="numeric"
                value={f.gymDurationMin}
                onChange={(e) => set('gymDurationMin', e.target.value.replace(/\D/g, ''))}
              />
            </Label>
            <div className="col-span-2">
              <Label text="Timezone">
                <input
                  className={field}
                  value={f.timezone}
                  onChange={(e) => set('timezone', e.target.value)}
                />
              </Label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-4">
            <Label text="Gym name">
              <input
                className={field}
                value={f.gymName}
                onChange={(e) => set('gymName', e.target.value)}
              />
            </Label>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => set('equipment', new Set(PRESETS.common))}
              >
                Common gym
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => set('equipment', new Set(PRESETS.home))}
              >
                Home (bodyweight + dumbbells)
              </Button>
            </div>
            <p className="num text-caption text-muted">{f.equipment.size} selected</p>
            <EquipmentPicker selected={f.equipment} onChange={(s) => set('equipment', s)} />
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {(splits.data ?? []).map((s: Split) => (
                <Chip key={s.id} selected={f.splitId === s.id} onClick={() => set('splitId', s.id)}>
                  {s.name}
                </Chip>
              ))}
            </div>
            {split && (
              <ul className="divide-y divide-line rounded-card border border-line bg-card shadow-card px-4">
                {split.days.map((d, i) => (
                  <li key={i} className="flex min-h-12 items-center justify-between gap-3">
                    <span className="w-10 text-caption text-muted">{WEEKDAYS[i]}</span>
                    <span className="flex-1">{dayName(d)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-caption text-muted">
              Exercises are picked from your gym's equipment. You can change every day later.
            </p>
          </div>
        )}

        {step === 5 && (
          <div className="flex flex-col gap-2">
            {(
              [
                ['workout', 'Workout'],
                ['meals', 'Meals'],
                ['water', 'Water'],
                ['bedtime', 'Bedtime'],
                ['morningBrief', 'Morning brief'],
                ['eveningSummary', 'Evening summary'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex min-h-12 items-center justify-between">
                <span>{label}</span>
                <input
                  type="checkbox"
                  role="switch"
                  className="switch"
                  checked={f.prefs[k]}
                  onChange={(e) => set('prefs', { ...f.prefs, [k]: e.target.checked })}
                />
              </label>
            ))}
            <p className="mt-2 text-caption text-muted">
              We'll ask for notification permission after your plan is ready.
            </p>
            <p className="mt-4 text-caption text-muted">
              Calorie and macro numbers are estimates, not medical advice.
            </p>
          </div>
        )}
      </Screen>
    </>
  );
}
