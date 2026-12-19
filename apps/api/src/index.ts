import { createApp } from './app.ts';
import type { Env } from './env.ts';
import { createServiceClient, createUserClient } from './lib/supabase.ts';
import { createAiService, xaiProvider } from './services/ai.ts';
import { verifySupabaseToken } from './middleware/auth.ts';

const app = createApp({
  verifyToken: verifySupabaseToken,
  userDb: createUserClient,
  serviceDb: createServiceClient,
  ai: (env) =>
    env.XAI_API_KEY && env.XAI_MODEL
      ? createAiService(xaiProvider(env.XAI_API_KEY, env.XAI_MODEL))
      : null,
});

export default {
  fetch: app.fetch,
  // Phase 4: reminders, Telegram and weekly reports run here.
  async scheduled(_event: ScheduledController, _env: Env, _ctx: ExecutionContext) {},
} satisfies ExportedHandler<Env>;
