import { useState } from 'react';
import { addDaysYmd, localClock, localDate, toMinutes } from '@repsutra/shared';
import { fmtClock } from '../../lib/format.ts';
import { useMe, useSleep } from '../../lib/queries.ts';
import { Card } from '../../ui/Card.tsx';
import { RangeBars } from '../../ui/charts/RangeBars.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';

export function SleepTab() {
  const me = useMe();
  const tz = me.data?.profile.timezone ?? 'Asia/Kolkata';
  const [range, setRange] = useState<'7' | '30'>('7');
  const to = localDate(tz);
  const from = addDaysYmd(to, range === '7' ? -6 : -29);
  const sleep = useSleep(from, to);
  const nights = (sleep.data?.logs ?? [])
    .filter((l) => l.end)
    .map((l) => ({
      label: new Date(`${l.localDate}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'narrow' }),
      startMin: toMinutes(localClock(tz, new Date(l.start))),
      endMin: toMinutes(localClock(tz, new Date(l.end!))),
    }));
  const m = sleep.data?.metrics;
  const p = me.data?.profile;
  const stats = m
    ? [
        ['Average', `${m.avgHours} h`],
        ['Bedtime', fmtClock(m.avgBedtime)],
        ['Wake', fmtClock(m.avgWake)],
        ['Wake consistency', `± ${m.wakeSdMinutes} min`],
        ['Nights under 7 h', String(m.nightsUnder7)],
        ['Target', `${sleep.data?.targetHours ?? 8} h`],
      ]
    : [];
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        label="Range"
        value={range}
        onChange={setRange}
        options={[
          { value: '7', label: '7 nights' },
          { value: '30', label: '30 nights' },
        ]}
      />
      {nights.length ? (
        <>
          <Card>
            <RangeBars
              nights={nights}
              targetBed={p ? toMinutes(p.sleepTime) : undefined}
              targetWake={p ? toMinutes(p.wakeTime) : undefined}
              label="Sleep windows"
            />
          </Card>
          <div className="grid grid-cols-2 gap-3">
            {stats.map(([k, v]) => (
              <Card key={k}>
                <p className="text-caption text-muted">{k}</p>
                <p className="num text-title font-semibold">{v}</p>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <EmptyState text="Tap Going to sleep and I'm up on Today to track sleep." />
      )}
    </div>
  );
}
