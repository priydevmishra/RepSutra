import { BottomNav } from '../../ui/BottomNav.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { TopBar } from '../../ui/TopBar.tsx';

export function ProgressScreen() {
  return (
    <>
      <TopBar title="Progress" />
      <Screen nav>
        <EmptyState text="Weight, training and sleep charts arrive in a later update." />
      </Screen>
      <BottomNav />
    </>
  );
}
