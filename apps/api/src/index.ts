import { createApp } from './app.ts';
import type { Env } from './env.ts';
import { createServiceClient, createUserClient } from './lib/supabase.ts';
import { createAiService, xaiProvider } from './services/ai.ts';
import { runCron } from './services/cron.ts';
import { telegramApi } from './services/telegram.ts';
import { verifySupabaseToken } from './middleware/auth.ts';
import type { Deps } from './env.ts';

const deps: Deps = {
  verifyToken: verifySupabaseToken,
  userDb: createUserClient,
  serviceDb: createServiceClient,
  ai: (env) =>
    env.XAI_API_KEY && env.XAI_MODEL
      ? createAiService(xaiProvider(env.XAI_API_KEY, env.XAI_MODEL))
      : null,
  telegram: (env) => (env.TG_BOT_TOKEN ? telegramApi(env.TG_BOT_TOKEN) : null),
};
const app = createApp(deps);

export default {
  fetch: app.fetch,
  // Every 15 min: Telegram reminders, weekly reports, Supabase keepalive (§12.3).
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      runCron(deps, env).then((r) => console.log(JSON.stringify({ cron: 'done', ...r }))),
    );
  },
} satisfies ExportedHandler<Env>;
