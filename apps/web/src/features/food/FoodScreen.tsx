import { BottomNav } from '../../ui/BottomNav.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { TopBar } from '../../ui/TopBar.tsx';

export function FoodScreen() {
  return (
    <>
      <TopBar title="Food" />
      <Screen nav>
        <EmptyState text="Meal logging and calorie targets arrive in the next update." />
      </Screen>
      <BottomNav />
    </>
  );
}
