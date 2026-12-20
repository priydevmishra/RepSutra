import type { SupabaseClient } from '@supabase/supabase-js';

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_KEY?: string;
  SUPABASE_JWT_SECRET?: string;
  ALLOWED_ORIGINS: string;
  LATEST_VERSION_CODE: string;
  LATEST_VERSION_NAME?: string;
  LATEST_APK_URL: string;
  LATEST_NOTES?: string;
  AI_DAILY_LIMIT?: string;
  /** Requests per minute per IP. Defaults to 120. */
  RATE_LIMIT_PER_MIN?: string;
  XAI_API_KEY?: string;
  XAI_MODEL?: string;
  TG_BOT_TOKEN?: string;
  TG_WEBHOOK_SECRET?: string;
  TG_BOT_USERNAME?: string;
}

export interface Variables {
  requestId: string;
  userId: string;
  db: SupabaseClient;
}

export type AppEnv = { Bindings: Env; Variables: Variables };

/** Injected so tests can replace Supabase and JWT verification. */
export interface Deps {
  verifyToken(token: string, env: Env): Promise<{ sub: string }>;
  userDb(token: string, env: Env): SupabaseClient;
  /** Service-role client: AI cache, cron, Telegram webhook, reports only. */
  serviceDb(env: Env): SupabaseClient;
  ai(env: Env): import('./services/ai.ts').AiService | null;
  telegram(env: Env): import('./services/telegram.ts').TelegramApi | null;
}
