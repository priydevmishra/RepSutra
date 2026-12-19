import type { SupabaseClient } from '@supabase/supabase-js';
import { localDate } from '@repsutra/shared';
import type { Deps, Env } from '../env.ts';
import { check } from '../lib/errors.ts';
import { cached } from './aicache.ts';
import { computeTargets, latestWeight } from './calorie.ts';
import { loadProfile } from './profile.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface WeeklyReport {
  weekStart: string;
  stats: Record<string, any>;
  aiSummary: { wins: string[]; focus: string[] } | null;
  createdAt: string;
}

export const toReport = (r: any): WeeklyReport => ({
  weekStart: r.week_start,
  stats: r.stats,
  aiSummary: r.ai_summary ?? null,
  createdAt: r.created_at,
});

/**
 * Build (or rebuild) one week's report with the service role (§15.3): numbers from the
 * `weekly_stats` SQL function with targets computed in code, then the AI wins/focus.
 * Targets use a rest-day day so the "within 10%" count is not inflated by gym-day extras.
 */
export async function generateReport(
  svc: SupabaseClient,
  deps: Deps,
  env: Env,
  userId: string,
  weekStart: string,
): Promise<WeeklyReport> {
  const [profile, weightKg] = await Promise.all([
    loadProfile(svc, userId),
    latestWeight(svc, userId),
  ]);
  const t = computeTargets(profile, weightKg, false);
  const stats = check(
    await svc.rpc('weekly_stats', {
      p_user: userId,
      p_week_start: weekStart,
      p_target_kcal: t?.kcal ?? null,
      p_target_protein: t?.proteinG ?? null,
      p_target_water: t?.waterMl ?? null,
    }),
  ) as Record<string, any>;

  let aiSummary: WeeklyReport['aiSummary'] = null;
  const ai = deps.ai(env);
  if (ai) {
    try {
      const out = await cached(
        svc,
        {
          userId,
          kind: 'weekly_summary',
          input: stats,
          day: localDate(profile.timezone),
          tz: profile.timezone,
          limit: Number(env.AI_DAILY_LIMIT ?? 30),
        },
        () => ai.weeklySummary(stats),
      );
      if (!out.fallback) aiSummary = { wins: out.wins, focus: out.focus };
    } catch (e) {
      // Over the daily cap or provider down: the numbers still make a useful report.
      console.log(JSON.stringify({ report: 'ai_skipped', user: userId, err: String(e) }));
    }
  }

  const row = check(
    await svc
      .from('weekly_reports')
      .upsert(
        {
          user_id: userId,
          week_start: weekStart,
          stats,
          ai_summary: aiSummary,
          created_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,week_start' },
      )
      .select('*')
      .single(),
  );
  return toReport(row);
}
