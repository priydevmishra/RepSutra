import { useState, type ReactNode } from 'react';
import { BottomNav } from '../../ui/BottomNav.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { BodyTab } from './BodyTab.tsx';
import { SleepTab } from './SleepTab.tsx';

type Tab = 'body' | 'training' | 'sleep' | 'reports';

export function ProgressScreen() {
  const [tab, setTab] = useState<Tab>('body');
  const content: Record<Tab, ReactNode> = {
    body: <BodyTab />,
    training: <EmptyState text="Training charts arrive in a later update." />,
    sleep: <SleepTab />,
    reports: <EmptyState text="Weekly reports arrive in a later update." />,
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
