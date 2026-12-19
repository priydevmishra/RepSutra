import { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { getDb } from '../../lib/db.ts';
import { isNative } from '../../lib/native.ts';
import { keys, queryClient } from '../../lib/queries.ts';
import { auth } from '../../lib/supabase.ts';
import { Button } from '../../ui/Button.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';

/** Settings › Health Connect (Android only). */
export function HealthRows({ tz }: { tz: string }) {
  const [available, setAvailable] = useState(false);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!isNative()) return;
    void import('../../lib/health.ts').then(async (h) => {
      setAvailable(await h.healthAvailable());
      setOn(h.healthEnabled());
    });
  }, []);
  if (!available) return <ListRow title="Health Connect" subtitle="Not available on this phone" />;
  const sync = async () => {
    setBusy(true);
    try {
      const h = await import('../../lib/health.ts');
      if (!h.healthEnabled() && !(await h.connectHealth())) {
        toast('Health Connect access was not granted');
        return;
      }
      setOn(true);
      const r = await h.syncHealth(tz);
      void queryClient.invalidateQueries({ queryKey: keys.today });
      void queryClient.invalidateQueries({ queryKey: ['sleep'] });
      toast(`Synced · ${r.sleep} nights · ${r.steps} days of steps`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <ListRow
        title={on ? 'Health Connect' : 'Connect Health Connect'}
        subtitle="Reads sleep and steps. Your own logs win."
        trailing={busy ? 'Syncing…' : on ? 'Sync now' : undefined}
        chevron={!on}
        onClick={busy ? undefined : () => void sync()}
      />
      {on && (
        <ListRow
          title="Disconnect"
          onClick={() =>
            void import('../../lib/health.ts').then(async (h) => {
              await h.disconnectHealth();
              setOn(false);
            })
          }
        />
      )}
    </>
  );
}

async function exportData() {
  const data = await api<unknown>('/me/export');
  const text = JSON.stringify(data, null, 2);
  const file = new File([text], 'repsutra-export.json', { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: 'RepSutra export' }).catch(() => {});
    return;
  }
  if (!isNative()) {
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  // Android WebView without file sharing: hand the JSON over via the clipboard.
  await navigator.clipboard.writeText(text);
  toast('Export copied. Paste it into a note or email to keep it.');
}

/** Settings › Your data: export (JSON) and delete account. */
export function DataRows() {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      await api('/me', { method: 'DELETE' });
      const db = await getDb();
      await db.delete().catch(() => {});
      localStorage.clear();
      queryClient.clear();
      await (await auth()).signOut().catch(() => {});
      location.replace('/');
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <>
      <ListRow
        title="Export data"
        subtitle="Everything you logged, as a JSON file"
        chevron
        onClick={() => void exportData().catch((e) => toast((e as Error).message))}
      />
      <ListRow
        title={<span className="text-critical">Delete account</span>}
        onClick={() => setConfirm(true)}
      />
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Delete account">
        <p className="mb-4 text-body">
          This permanently deletes your account, workouts, meals, sleep and reports. It cannot be
          undone. Export your data first if you want a copy.
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="danger" full disabled={busy} onClick={() => void remove()}>
            Delete account and all data
          </Button>
          <Button variant="secondary" full onClick={() => setConfirm(false)}>
            Keep my account
          </Button>
        </div>
      </Sheet>
    </>
  );
}
