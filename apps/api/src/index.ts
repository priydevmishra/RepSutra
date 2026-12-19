import { createApp } from './app.ts';
import type { Env } from './env.ts';
import { createUserClient } from './lib/supabase.ts';
import { verifySupabaseToken } from './middleware/auth.ts';

const app = createApp({ verifyToken: verifySupabaseToken, userDb: createUserClient });

export default {
  fetch: app.fetch,
  // Phase 4: reminders, Telegram and weekly reports run here.
  async scheduled(_event: ScheduledController, _env: Env, _ctx: ExecutionContext) {},
} satisfies ExportedHandler<Env>;
