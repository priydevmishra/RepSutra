import type { GoTrueClient, Session } from '@supabase/auth-js';
import { env } from './env.ts';

const STORAGE_KEY = 'repsutra-auth';
let client: Promise<GoTrueClient> | null = null;

/**
 * Supabase Auth only (email OTP, or the magic link from the default email template). The data goes through our API, so the client loads just
 * `@supabase/auth-js` (the auth part of supabase-js), lazily, to keep the entry chunk small.
 */
export function auth(): Promise<GoTrueClient> {
  client ??= import('@supabase/auth-js').then(
    ({ AuthClient }) =>
      new AuthClient({
        url: `${env.supabaseUrl}/auth/v1`,
        headers: { apikey: env.supabaseAnonKey!, Authorization: `Bearer ${env.supabaseAnonKey}` },
        storageKey: STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      }),
  );
  return client;
}

/** Quick synchronous hint for first paint: is there a stored session at all? */
export function hasStoredSession(): boolean {
  try {
    return !!localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
}

/**
 * Magic-link sign-in. Supabase's default email template (it can't be edited without custom
 * SMTP) sends a link, not the 6-digit code, and the link lands back on the app with
 * `#access_token=…&refresh_token=…` in the URL. Turn that into a session and clear the hash.
 * Returns an error message when the link was bad or expired, otherwise null.
 */
export async function consumeAuthRedirect(): Promise<string | null> {
  const hash = typeof location === 'undefined' ? '' : location.hash.replace(/^#/, '');
  if (!hash || !/(^|&)(access_token|error)=/.test(hash)) return null;
  const params = new URLSearchParams(hash);
  history.replaceState(null, '', location.pathname + location.search);
  const error = params.get('error_description') ?? params.get('error');
  if (error) return error.replace(/\+/g, ' ');
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) return null;
  const { error: setError } = await (await auth()).setSession({ access_token, refresh_token });
  return setError ? 'That sign-in link did not work. Request a new one.' : null;
}

export async function accessToken(): Promise<string | null> {
  const { data } = await (await auth()).getSession();
  return data.session?.access_token ?? null;
}

export type { Session };
