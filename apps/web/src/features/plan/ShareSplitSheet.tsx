import { useState } from 'react';
import { APP_NAME } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { keys, queryClient } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';

/** Share this gym's week as a 6-character code, or import a friend's code (§16.6). */
export function ShareSplitSheet(p: {
  open: boolean;
  mode: 'share' | 'import';
  gymId: string;
  gymName: string;
  onClose: () => void;
}) {
  const [code, setCode] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => {
    setCode(null);
    setInput('');
    p.onClose();
  };

  const share = async () => {
    setBusy(true);
    try {
      const r = await api<{ code: string }>('/splits/share', {
        method: 'POST',
        body: { gymId: p.gymId },
      });
      setCode(r.code);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    const text = `My ${APP_NAME} split: open ${APP_NAME} › Plan › Import split and enter ${code}`;
    if (navigator.share) await navigator.share({ text }).catch(() => {});
    else {
      await navigator.clipboard?.writeText(code ?? '');
      toast('Code copied');
    }
  };
  const doImport = async () => {
    setBusy(true);
    try {
      const r = await api<{ swapped: number; dropped: number }>('/splits/import', {
        method: 'POST',
        body: { code: input, gymId: p.gymId },
      });
      void queryClient.invalidateQueries({ queryKey: keys.plan(p.gymId) });
      void queryClient.invalidateQueries({ queryKey: keys.today });
      toast(
        r.swapped || r.dropped
          ? `Imported · ${r.swapped} swapped${r.dropped ? ` · ${r.dropped} not available` : ''}`
          : 'Imported',
      );
      close();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={p.open}
      onClose={close}
      title={p.mode === 'share' ? 'Share split' : 'Import split'}
    >
      {p.mode === 'share' ? (
        code ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <p className="num text-big font-semibold tracking-[0.2em]">{code}</p>
            <p className="text-caption text-muted">
              Friends enter this code in Plan › Import split.
            </p>
            <Button full onClick={() => void send()}>
              Send code
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-caption text-muted">
              Shares the 7 days of {p.gymName}: exercises, sets, reps and rest. Your weights stay
              private.
            </p>
            <Button full disabled={busy} onClick={() => void share()}>
              Create code
            </Button>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-caption text-muted">
            This replaces all 7 days for {p.gymName}. Exercises your gym can't do are swapped.
          </p>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase().slice(0, 6))}
            placeholder="ABC234"
            aria-label="Share code"
            autoCapitalize="characters"
            className="num min-h-12 rounded-btn border border-line-strong bg-card px-4 text-center text-title tracking-[0.2em]"
          />
          <Button full disabled={busy || input.length !== 6} onClick={() => void doImport()}>
            Import
          </Button>
        </div>
      )}
    </Sheet>
  );
}
