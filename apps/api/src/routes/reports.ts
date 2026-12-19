import { Hono } from 'hono';
import { isoWeekday, localDate, weekStart } from '@repsutra/shared';
import type { AppEnv, Deps } from '../env.ts';
import { badRequest, check, notFound } from '../lib/errors.ts';
import { loadProfile } from '../services/profile.ts';
import { generateReport, toReport } from '../services/report.ts';

const YMD = /^\d{4}-\d{2}-\d{2}$/;

export const reportRoutes = (deps: Deps) =>
  new Hono<AppEnv>()
    .get('/', async (c) => {
      const { db, userId } = c.var;
      const rows =
        check(
          await db
            .from('weekly_reports')
            .select('*')
            .eq('user_id', userId)
            .order('week_start', { ascending: false })
            .limit(52),
        ) ?? [];
      return c.json(rows.map(toReport));
    })
    .get('/:weekStart', async (c) => {
      const { db, userId } = c.var;
      const row = check(
        await db
          .from('weekly_reports')
          .select('*')
          .eq('user_id', userId)
          .eq('week_start', c.req.param('weekStart'))
          .maybeSingle(),
      );
      if (!row) throw notFound('Report');
      return c.json(toReport(row));
    })
    .post('/:weekStart/regenerate', async (c) => {
      const { db, userId } = c.var;
      const ws = c.req.param('weekStart');
      if (!YMD.test(ws) || isoWeekday(ws) !== 1) throw badRequest('weekStart must be a Monday');
      const p = await loadProfile(db, userId);
      if (ws > weekStart(localDate(p.timezone))) throw badRequest('That week has not started');
      return c.json(await generateReport(deps.serviceDb(c.env), deps, c.env, userId, ws));
    });
