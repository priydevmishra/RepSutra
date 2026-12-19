import type { GoTrueClient, Session } from '@supabase/auth-js';
import { env } from './env.ts';

const STORAGE_KEY = 'repsutra-auth';
let client: Promise<GoTrueClient> | null = null;

/**
 * Supabase Auth only (email OTP). The data goes through our API, so the client loads just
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

export async function accessToken(): Promise<string | null> {
  const { data } = await (await auth()).getSession();
  return data.session?.access_token ?? null;
}

export type { Session };
