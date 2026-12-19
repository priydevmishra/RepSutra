import type { SupabaseClient } from '@supabase/supabase-js';
import { dayBounds } from '@repsutra/shared';
import { AppError, check } from '../lib/errors.ts';
import { inputHash, type AiResult } from './ai.ts';

/**
 * Cache per user per day in ai_suggestions (service role: the table has no client policies),
 * enforce AI_DAILY_LIMIT, log token usage. Fallback answers are never cached.
 */
export async function cached<T>(
  svc: SupabaseClient,
  p: { userId: string; kind: string; input: unknown; day: string; tz: string; limit: number },
  run: () => Promise<AiResult<T>>,
): Promise<T & { cached?: boolean; fallback?: boolean }> {
  const hash = await inputHash(p.kind, { input: p.input, day: p.day });
  const hit = check(
    await svc
      .from('ai_suggestions')
      .select('response')
      .eq('user_id', p.userId)
      .eq('kind', p.kind)
      .eq('input_hash', hash)
      .maybeSingle(),
  ) as { response: T } | null;
  if (hit) return { ...hit.response, cached: true };
  const { start } = dayBounds(p.tz, p.day);
  const used = (
    check(
      await svc
        .from('ai_suggestions')
        .select('id')
        .eq('user_id', p.userId)
        .gte('created_at', start.toISOString()),
    ) ?? []
  ).length;
  if (used >= p.limit)
    throw new AppError(429, 'ai_limit', `Daily AI limit reached (${p.limit}). Try again tomorrow.`);
  const r = await run();
  console.log(
    JSON.stringify({ ai: p.kind, user: p.userId, tokens: r.tokens, fallback: r.fallback }),
  );
  if (!r.fallback) {
    check(
      await svc.from('ai_suggestions').upsert(
        {
          user_id: p.userId,
          kind: p.kind,
          input_hash: hash,
          response: r.data,
          tokens: r.tokens,
          created_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,kind,input_hash' },
      ),
    );
  }
  return { ...(r.data as T), fallback: r.fallback };
}
