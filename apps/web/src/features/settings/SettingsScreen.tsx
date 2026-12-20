import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import { APP_NAME } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { isNative } from '../../lib/native.ts';
import { APP_VERSION, APP_VERSION_CODE } from '../../lib/env.ts';
import { fmtClock, fmtInt } from '../../lib/format.ts';
import {
  loadPrefs,
  requestPermission,
  savePrefs,
  type ReminderPrefs,
} from '../../lib/notifications.ts';
import { keys, queryClient, useMe } from '../../lib/queries.ts';
import { auth } from '../../lib/supabase.ts';
import { discardRejected, retryRejected, useSync } from '../../lib/sync.ts';
import { getTheme, setTheme, type Theme } from '../../lib/theme.ts';
import { checkForUpdate } from '../../lib/update.ts';
import { Button } from '../../ui/Button.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { ProfileSheet } from './ProfileSheet.tsx';
import { TelegramSection } from './TelegramSection.tsx';
import { DataRows, HealthRows } from './DataSection.tsx';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-1 text-caption font-semibold text-muted">{title}</h2>
      <div className="divide-y divide-line rounded-card border border-line bg-card shadow-card px-4">
        {children}
      </div>
    </section>
  );
}

export function SettingsScreen() {
  const [, navigate] = useLocation();
  const me = useMe();
  const sync = useSync();
  const [theme, setThemeState] = useState<Theme>(getTheme());
  const [prefs, setPrefs] = useState<ReminderPrefs>(loadPrefs());
  const [times, setTimes] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const p = me.data?.profile;
  const t = me.data?.targets;

  const saveTimes = useMutation({
    mutationFn: (body: Record<string, unknown>) => api('/me', { method: 'PUT', body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.me });
      void queryClient.invalidateQueries({ queryKey: keys.today });
      setTimes(false);
      toast('Saved');
    },
    onError: (e) => toast((e as Error).message),
  });

  const updatePrefs = (next: ReminderPrefs) => {
    setPrefs(next);
    savePrefs(next);
    if (Object.values(next).some(Boolean)) void requestPermission();
    void queryClient.invalidateQueries({ queryKey: ['plan'] });
    // Telegram users: the server keeps its own copy of the toggles.
    if (p && p.notifyChannel !== 'local')
      void api('/me/reminders', { method: 'PUT', body: next }).catch(() => {});
  };

  return (
    <>
      <TopBar
        title="Settings"
        leading={
          <button
            type="button"
            aria-label="Back"
            className="-ml-3 flex h-12 w-12 items-center justify-center"
            onClick={() => navigate('/')}
          >
            <ArrowLeft size={20} strokeWidth={1.75} />
          </button>
        }
      />
      <Screen>
        <Section title="Profile">
          <ListRow
            title={p?.displayName || 'You'}
            subtitle={
              me.data?.weightKg ? `${me.data.weightKg} kg · ${p?.heightCm ?? '–'} cm` : undefined
            }
          />
          {t && (
            <ListRow
              title="Daily target"
              subtitle="Estimates only, not medical advice."
              trailing={`${fmtInt(t.kcal)} kcal · ${t.proteinG} g protein`}
            />
          )}
        </Section>

        <Section title="Daily times">
          <ListRow
            title="Wake · sleep · gym"
            trailing={
              p
                ? `${fmtClock(p.wakeTime)} · ${fmtClock(p.sleepTime)} · ${fmtClock(p.gymTime) || '–'}`
                : ''
            }
            chevron
            onClick={() => setTimes(true)}
          />
        </Section>

        <Section title="Gym">
          <ListRow title="Gyms and equipment" chevron onClick={() => navigate('/equipment')} />
        </Section>

        <Section title="Reminders">
          {(
            [
              ['workout', 'Workout (15 min before gym)'],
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
                checked={prefs[k]}
                onChange={(e) => updatePrefs({ ...prefs, [k]: e.target.checked })}
              />
            </label>
          ))}
        </Section>

        <Section title="Telegram">
          {p && <TelegramSection channel={p.notifyChannel} prefs={prefs} />}
        </Section>

        {p && isNative() && (
          <Section title="Health Connect">
            <HealthRows tz={p.timezone} />
          </Section>
        )}

        <Section title="Appearance">
          <div className="py-3">
            <SegmentedControl
              label="Theme"
              value={theme}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              onChange={(v) => {
                setThemeState(v);
                setTheme(v);
              }}
            />
          </div>
          <ListRow title="Units" trailing="Metric" />
        </Section>

        <Section title="Sync">
          <ListRow title="Waiting to sync" trailing={String(sync.pending)} />
          {sync.rejected > 0 && (
            <div className="py-3">
              <p className="mb-2 text-body">Sync issues: {sync.rejected}</p>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => void retryRejected()}>
                  Retry
                </Button>
                <Button variant="danger" onClick={() => void discardRejected()}>
                  Discard
                </Button>
              </div>
            </div>
          )}
        </Section>

        <Section title="Your data">
          <DataRows />
        </Section>

        <Section title="App">
          <ListRow title={APP_NAME} trailing={`${APP_VERSION} (${APP_VERSION_CODE})`} />
          <ListRow
            title="Check for update"
            chevron
            onClick={async () => {
              const v = await checkForUpdate(true);
              if (v) window.open(v.apkUrl, '_blank');
              else toast("You're on the latest version");
            }}
          />
          <ListRow
            title="Sign out"
            onClick={async () => {
              await (await auth()).signOut();
              queryClient.clear();
            }}
          />
        </Section>

        <footer className="mt-10 mb-2 text-center">
          <p className="text-caption text-muted">
            Designed and developed by <span className="font-semibold text-fg">Priydev Mishra</span>
          </p>
          <p className="mt-1 text-caption text-muted">
            Want to contribute?{' '}
            <a
              href="mailto:priydevmishra389@gmail.com"
              className="font-semibold text-accent underline-offset-2 hover:underline"
            >
              priydevmishra389@gmail.com
            </a>
          </p>
        </footer>
      </Screen>

      {me.data && profileOpen && (
        <ProfileSheet me={me.data} open={profileOpen} onClose={() => setProfileOpen(false)} />
      )}
      <Sheet open={times} onClose={() => setTimes(false)} title="Daily times">
        {p && (
          <TimesForm
            initial={{ wakeTime: p.wakeTime, sleepTime: p.sleepTime, gymTime: p.gymTime ?? '' }}
            busy={saveTimes.isPending}
            onSave={(v) => saveTimes.mutate({ ...v, gymTime: v.gymTime || null })}
          />
        )}
      </Sheet>
    </>
  );
}

function TimesForm(p: {
  initial: { wakeTime: string; sleepTime: string; gymTime: string };
  busy: boolean;
  onSave: (v: { wakeTime: string; sleepTime: string; gymTime: string }) => void;
}) {
  const [v, setV] = useState(p.initial);
  const field = 'h-12 w-full rounded-btn border border-line-strong bg-card px-3';
  return (
    <div className="flex flex-col gap-3">
      {(
        [
          ['wakeTime', 'Wake time'],
          ['sleepTime', 'Sleep time'],
          ['gymTime', 'Gym time'],
        ] as const
      ).map(([k, l]) => (
        <label key={k}>
          <span className="mb-1 block text-caption text-muted">{l}</span>
          <input
            type="time"
            className={field}
            value={v[k]}
            onChange={(e) => setV({ ...v, [k]: e.target.value })}
          />
        </label>
      ))}
      <Button full disabled={p.busy} onClick={() => p.onSave(v)}>
        Save
      </Button>
    </div>
  );
}
