import type { SupabaseClient } from '@supabase/supabase-js';
import {
  nextLocalOccurrence,
  REMINDER_PREF,
  serverReminderTimes,
  type Profile,
  type ServerReminderType,
} from '@repsutra/shared';
import type { ReminderPrefs } from '@repsutra/shared/schemas';
import { check } from '../lib/errors.ts';

/**
 * Rebuild the user's `reminders` rows (service role; the table has no client policies).
 * Only Telegram users get rows (§14). Toggles come from `prefs` when given, otherwise from the
 * rows already stored, so a change of daily times keeps what the user switched off.
 */
export async function syncReminders(
  svc: SupabaseClient,
  userId: string,
  profile: Profile,
  prefs?: ReminderPrefs,
  now = new Date(),
): Promise<number> {
  const existing = (check(
    await svc.from('reminders').select('type, enabled').eq('user_id', userId),
  ) ?? []) as { type: ServerReminderType; enabled: boolean }[];
  check(await svc.from('reminders').delete().eq('user_id', userId));
  if (profile.notifyChannel === 'local') return 0;
  const was = new Map(existing.map((r) => [r.type, r.enabled]));
  const rows = serverReminderTimes(profile).map((r) => ({
    user_id: userId,
    type: r.type,
    local_time: r.localTime,
    enabled: prefs ? prefs[REMINDER_PREF[r.type]] : (was.get(r.type) ?? true),
    next_fire_at: nextLocalOccurrence(profile.timezone, r.localTime, now).toISOString(),
  }));
  check(await svc.from('reminders').insert(rows));
  return rows.length;
}
