import { Hono } from 'hono';
import { HealthImport } from '@repsutra/shared/schemas';
import { localDate } from '@repsutra/shared';
import type { AppEnv } from '../env.ts';
import { check } from '../lib/errors.ts';
import { valid } from '../lib/validate.ts';
import { loadProfile } from '../services/profile.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Health Connect import (§15.1, Phase 5). One sleep log per wake-up day: a manual log
 * (button, notification, Telegram, prompt) for that day always wins.
 */
export const healthRoutes = new Hono<AppEnv>().post(
  '/import',
  valid('json', HealthImport),
  async (c) => {
    const { db, userId } = c.var;
    const b = c.req.valid('json');
    const p = await loadProfile(db, userId);
    let sleepAdded = 0;
    if (b.sleep.length) {
      const days = b.sleep.map((s) => localDate(p.timezone, new Date(s.end)));
      const existing = (check(
        await db
          .from('sleep_logs')
          .select('id, local_date, source')
          .eq('user_id', userId)
          .in('local_date', days),
      ) ?? []) as any[];
      for (const [i, s] of b.sleep.entries()) {
        if (Date.parse(s.end) <= Date.parse(s.start)) continue;
        const day = days[i]!;
        const have = existing.find((e) => e.local_date === day);
        if (have && have.source !== 'health_connect') continue; // manual wins
        check(
          await db.from('sleep_logs').upsert({
            id: have?.id ?? crypto.randomUUID(),
            user_id: userId,
            sleep_start: s.start,
            sleep_end: s.end,
            local_date: day,
            source: 'health_connect',
          }),
        );
        if (!have) existing.push({ local_date: day, source: 'health_connect' });
        sleepAdded++;
      }
    }
    if (b.steps.length) {
      check(
        await db.from('daily_steps').upsert(
          b.steps.map((s) => ({
            user_id: userId,
            local_date: s.date,
            steps: s.steps,
            source: 'health_connect',
            updated_at: new Date().toISOString(),
          })),
          { onConflict: 'user_id,local_date' },
        ),
      );
    }
    return c.json({ sleep: sleepAdded, steps: b.steps.length });
  },
);
