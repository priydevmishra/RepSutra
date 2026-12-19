import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Profile } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import type { ReminderPrefs } from '../../lib/notifications.ts';
import { keys, useTelegram } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';
import { toast } from '../../ui/Toast.tsx';

type Channel = Profile['notifyChannel'];

/** Settings › Reminders channel + Telegram link (§14). */
export function TelegramSection({ channel, prefs }: { channel: Channel; prefs: ReminderPrefs }) {
  const qc = useQueryClient();
  const [code, setCode] = useState<{ code: string; url: string; expiresAt: string } | null>(null);
  const tg = useTelegram();
  const waiting = !!code && !tg.data?.linked && Date.parse(code.expiresAt) > Date.now();
  // While a code is open, check every few seconds whether the chat got linked.
  useTelegramPoll(waiting, () => void tg.refetch());

  const setChannel = async (c: Channel) => {
    try {
      await api('/me', { method: 'PUT', body: { notifyChannel: c } });
      if (c !== 'local') await api('/me/reminders', { method: 'PUT', body: prefs });
      void qc.invalidateQueries({ queryKey: keys.me });
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const getCode = async () => {
    try {
      setCode(await api('/telegram/link-code', { method: 'POST' }));
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const unlink = async () => {
    await api('/telegram', { method: 'DELETE' }).catch(() => {});
    setCode(null);
    void tg.refetch();
  };

  if (tg.data && !tg.data.available)
    return (
      <p className="py-3 text-caption text-muted">Telegram is not set up on the server yet.</p>
    );
  return (
    <>
      <div className="py-3">
        <p className="mb-2 text-caption text-muted">Send reminders to</p>
        <SegmentedControl
          label="Reminder channel"
          value={channel}
          onChange={(c) => void setChannel(c)}
          options={[
            { value: 'local', label: 'This phone' },
            { value: 'telegram', label: 'Telegram' },
            { value: 'both', label: 'Both' },
          ]}
        />
      </div>
      {tg.data?.linked ? (
        <ListRow
          title="Telegram linked"
          subtitle={
            tg.data.mutedUntil && Date.parse(tg.data.mutedUntil) > Date.now()
              ? 'Muted for today'
              : 'Reply 250 to log water, /help for more'
          }
          trailing={
            <button type="button" className="text-critical" onClick={unlink}>
              Unlink
            </button>
          }
        />
      ) : code && waiting ? (
        <div className="flex flex-col gap-2 py-3">
          <p className="text-caption text-muted">
            Open the bot and tap Start. Code <span className="num text-fg">{code.code}</span> works
            for 10 min.
          </p>
          <a
            href={code.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-[10px] bg-accent px-4 text-body font-semibold text-on-accent"
          >
            Open Telegram
          </a>
        </div>
      ) : (
        <div className="py-3">
          <Button variant="secondary" full onClick={getCode}>
            Link Telegram
          </Button>
        </div>
      )}
    </>
  );
}

function useTelegramPoll(on: boolean, tick: () => void) {
  useEffect(() => {
    if (!on) return;
    const id = setInterval(tick, 4000);
    return () => clearInterval(id);
  }, [on]);
}
