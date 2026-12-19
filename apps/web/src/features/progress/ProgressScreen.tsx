import { useState, type ReactNode } from 'react';
import { BottomNav } from '../../ui/BottomNav.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { BodyTab } from './BodyTab.tsx';
import { ReportsTab } from './ReportsTab.tsx';
import { SleepTab } from './SleepTab.tsx';
import { TrainingTab } from './TrainingTab.tsx';

type Tab = 'body' | 'training' | 'sleep' | 'reports';

const TAB_KEY = 'repsutra-progress-tab';

export function ProgressScreen() {
  // Remember the tab so Back from a report lands on Reports again.
  const [tab, setTabState] = useState<Tab>(
    () => (sessionStorage.getItem(TAB_KEY) as Tab | null) ?? 'body',
  );
  const setTab = (t: Tab) => {
    sessionStorage.setItem(TAB_KEY, t);
    setTabState(t);
  };
  const content: Record<Tab, ReactNode> = {
    body: <BodyTab />,
    training: <TrainingTab />,
    sleep: <SleepTab />,
    reports: <ReportsTab />,
  };
  return (
    <>
      <TopBar title="Progress" />
      <Screen nav>
        <div className="mb-4">
          <SegmentedControl
            label="Progress section"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'body', label: 'Body' },
              { value: 'training', label: 'Training' },
              { value: 'sleep', label: 'Sleep' },
              { value: 'reports', label: 'Reports' },
            ]}
          />
        </div>
        {content[tab]}
      </Screen>
      <BottomNav />
    </>
  );
}
