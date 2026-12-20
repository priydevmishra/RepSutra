import { useEffect, useState } from 'react';
import { isConfigured } from './lib/env.ts';
import { auth, consumeAuthRedirect, hasStoredSession, type Session } from './lib/supabase.ts';
import { fireResume, initNative, onResume } from './lib/native.ts';
import { startSync } from './lib/sync.ts';
import { useMe } from './lib/queries.ts';
import { AppRoutes } from './routes.tsx';
import { AuthScreen } from './features/auth/AuthScreen.tsx';
import { restoreFromDexie } from './features/workout/store.ts';
import { lazyNamed } from './lib/lazy.ts';
import { ToastHost } from './ui/Toast.tsx';
import { Skeleton } from './ui/Skeleton.tsx';
import { Suspense } from 'react';

const Onboarding = lazyNamed(() => import('./features/onboarding/Onboarding.tsx'), 'Onboarding');

export function App() {
  if (!isConfigured()) return <SetupNeeded />;
  return (
    <>
      <AuthGate />
      <ToastHost />
    </>
  );
}

function AuthGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe = () => {};
    void auth().then(async (a) => {
      const { data } = a.onAuthStateChange((_e, s) => setSession(s));
      unsubscribe = () => data.subscription.unsubscribe();
      setLinkError(await consumeAuthRedirect());
      const current = await a.getSession();
      setSession(current.data.session);
    });
    void initNative(fireResume);
    startSync(onResume);
    void restoreFromDexie();
    return () => unsubscribe();
  }, []);

  if (session === undefined)
    return hasStoredSession() ? <Skeleton className="p-4" lines={4} /> : null;
  if (!session) return <AuthScreen linkError={linkError} />;
  return <SignedIn />;
}

function SignedIn() {
  const me = useMe();
  if (me.isPending) return <Skeleton className="p-4" lines={4} />;
  if (me.isError && !me.data)
    return (
      <div className="p-6 text-center text-muted">
        Couldn't load your profile. Check your connection and reopen the app.
      </div>
    );
  if (!me.data.profile.onboarded)
    return (
      <Suspense fallback={null}>
        <Onboarding />
      </Suspense>
    );
  return <AppRoutes />;
}

function SetupNeeded() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="mb-2 text-section font-semibold">Setup needed</h1>
      <p className="text-muted">
        Add VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_API_URL to apps/web/.env.local, then
        rebuild.
      </p>
    </main>
  );
}
