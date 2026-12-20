import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env.ts';
import { AppError } from '../lib/errors.ts';

interface Bucket {
  tokens: number;
  at: number;
}

/**
 * Simple per-isolate token bucket per IP (good enough for v1).
 * RATE_LIMIT_PER_MIN overrides the default, e.g. a high value in .dev.vars for local testing.
 */
export const rateLimit = (defaultPerMinute = 120) => {
  const buckets = new Map<string, Bucket>();
  return createMiddleware<AppEnv>(async (c, next) => {
    const perMinute = Number(c.env?.RATE_LIMIT_PER_MIN) || defaultPerMinute;
    const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
    const now = Date.now();
    const b = buckets.get(ip) ?? { tokens: perMinute, at: now };
    b.tokens = Math.min(perMinute, b.tokens + ((now - b.at) / 60_000) * perMinute);
    b.at = now;
    if (b.tokens < 1) throw new AppError(429, 'rate_limited', 'Too many requests');
    b.tokens -= 1;
    buckets.set(ip, b);
    if (buckets.size > 5000) buckets.clear();
    await next();
  });
};
