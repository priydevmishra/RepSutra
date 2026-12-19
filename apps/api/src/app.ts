import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { requestId } from 'hono/request-id';
import type { AppEnv, Deps } from './env.ts';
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
import {
  bodyRoutes,
  favouriteRoutes,
  mealRoutes,
  sleepRoutes,
  waterRoutes,
} from './routes/logs.ts';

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

  const v1 = new Hono<AppEnv>();
  v1.route('/', publicRoutes);
  v1.use('*', auth(deps));
  v1.route('/me', meRoutes);
  v1.route('/today', todayRoutes);
  v1.route('/equipment', equipmentRoutes);
  v1.route('/gyms', gymRoutes);
  v1.route('/exercises', exerciseRoutes);
  v1.route('/plan', planRoutes);
  v1.route('/sessions', sessionRoutes);
  v1.route('/sync', syncRoutes);
  v1.route('/meals', mealRoutes);
  v1.route('/favourites', favouriteRoutes);
  v1.route('/water', waterRoutes);
  v1.route('/sleep', sleepRoutes);
  v1.route('/body-metrics', bodyRoutes);
  v1.route('/ai', aiRoutes(deps));

  app.route('/v1', v1);
  app.onError(onError);
  app.notFound(onNotFound);
  return app;
}
