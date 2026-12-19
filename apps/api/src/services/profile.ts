import type { SupabaseClient } from '@supabase/supabase-js';
import { check, notFound } from '../lib/errors.ts';
import { toProfile } from './mappers.ts';

export async function loadProfile(db: SupabaseClient, userId: string) {
  const row = check(await db.from('profiles').select('*').eq('user_id', userId).maybeSingle());
  if (!row) throw notFound('Profile');
  return toProfile(row);
}
