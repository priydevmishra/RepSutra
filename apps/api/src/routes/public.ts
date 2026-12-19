import { Hono } from 'hono';
import type { AppEnv } from '../env.ts';

export const publicRoutes = new Hono<AppEnv>()
  .get('/health', (c) => c.json({ ok: true }))
  .get('/app/version', (c) => {
    c.header('Cache-Control', 'public, max-age=300');
    return c.json({
      versionCode: Number(c.env.LATEST_VERSION_CODE || 1),
      versionName: c.env.LATEST_VERSION_NAME ?? '0.1.0',
      apkUrl: c.env.LATEST_APK_URL ?? '',
      notes: c.env.LATEST_NOTES ?? '',
    });
  });
