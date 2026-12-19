import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { requestId } from 'hono/request-id';
import type { AppEnv, Deps, Env } from './env.ts';
import { auth } from './middleware/auth.ts';
import { onError, onNotFound } from './middleware/errors.ts';
import { rateLimit } from './middleware/rateLimit.ts';
import { equipmentRoutes } from './routes/equipment.ts';
import { exerciseRoutes } from './routes/exercises.ts';
import { gymRoutes } from './routes/gyms.ts';
import { meRoutes } from './routes/me.ts';
import { planRoutes } from './routes/plan.ts';
import { publicRoutes } from './routes/public.ts';
import { sessionRoutes } from './routes/sessions.ts';
import { syncRoutes } from './routes/sync.ts';
import { todayRoutes } from './routes/today.ts';
import { aiRoutes } from './routes/ai.ts';
import { reportRoutes } from './routes/reports.ts';
import { telegramUserRoutes, telegramWebhook } from './routes/telegram.ts';
import { trainingRoutes } from './routes/training.ts';
import { splitRoutes } from './routes/splits.ts';
import { healthRoutes } from './routes/health.ts';
import {
  bodyRoutes,
  favouriteRoutes,
  mealRoutes,
  sleepRoutes,
  waterRoutes,
} from './routes/logs.ts';

/** Every signed-in route. Mounted behind auth, and reused by the Telegram bot as the linked user. */
export function userRoutes(deps: Deps) {
  const r = new Hono<AppEnv>();
  r.route('/me', meRoutes(deps));
  r.route('/today', todayRoutes);
  r.route('/equipment', equipmentRoutes);
  r.route('/gyms', gymRoutes);
  r.route('/exercises', exerciseRoutes);
  r.route('/plan', planRoutes);
  r.route('/sessions', sessionRoutes);
  r.route('/sync', syncRoutes);
  r.route('/meals', mealRoutes);
  r.route('/favourites', favouriteRoutes);
  r.route('/water', waterRoutes);
  r.route('/sleep', sleepRoutes);
  r.route('/body-metrics', bodyRoutes);
  r.route('/ai', aiRoutes(deps));
  r.route('/reports', reportRoutes(deps));
  r.route('/training', trainingRoutes);
  r.route('/telegram', telegramUserRoutes(deps));
  r.route('/splits', splitRoutes(deps));
  r.route('/health', healthRoutes);
  return r;
}

/**
 * Calls the user routes in-process for `userId` with the service-role client. Only the Telegram
 * webhook and cron use this, after they have resolved the user from a linked chat; every route
 * filters by `userId`, so the bot can only touch that user's rows.
 */
export type AsUser = (path: string, init?: RequestInit) => Promise<Response>;
export function asUserFactory(deps: Deps, routes: Hono<AppEnv>) {
  return (env: Env, userId: string): AsUser => {
    const inner = new Hono<AppEnv>();
    inner.use('*', async (c, next) => {
      c.set('userId', userId);
      c.set('db', deps.serviceDb(c.env));
      await next();
    });
    inner.route('/', routes);
    inner.onError(onError);
    return async (path, init) =>
      inner.request(
        path,
        {
          ...init,
          headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
        },
        env,
      );
  };
}

export function createApp(deps: Deps) {
  const app = new Hono<AppEnv>();
  app.use('*', async (c, next) => {
    const allowed = (c.env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return cors({
      origin: (origin) => (allowed.includes(origin) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type'],
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      maxAge: 86400,
    })(c, next);
  });
  app.use('*', requestId());
  app.use('*', rateLimit());

  const routes = userRoutes(deps);
  const asUser = asUserFactory(deps, routes);

  const v1 = new Hono<AppEnv>();
  v1.route('/', publicRoutes);
  v1.route('/telegram/webhook', telegramWebhook(deps, asUser));
  v1.use('*', auth(deps));
  v1.route('/', routes);

  app.route('/v1', v1);
  app.onError(onError);
  app.notFound(onNotFound);
  return Object.assign(app, { asUser });
}
