import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Env } from '../env.ts';

const opts = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};

/** Client acting as the caller, so RLS applies. */
export function createUserClient(token: string, env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    ...opts,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/** Service-role client. Only for cron, Telegram webhook and report generation. */
export function createServiceClient(env: Env): SupabaseClient {
  if (!env.SUPABASE_SERVICE_KEY) throw new Error('SUPABASE_SERVICE_KEY missing');
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY, opts);
}
