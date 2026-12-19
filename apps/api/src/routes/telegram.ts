import { Hono } from 'hono';
import type { AsUser } from '../app.ts';
import type { AppEnv, Deps, Env } from '../env.ts';
import { AppError, check } from '../lib/errors.ts';
import { handleUpdate, linkCode } from '../services/telegram.ts';

const CODE_TTL_MS = 10 * 60_000;

/** Signed-in: link code + link status. channel_links has no client policies → service role. */
export const telegramUserRoutes = (deps: Deps) =>
  new Hono<AppEnv>()
    .get('/', async (c) => {
      const row = check(
        await deps
          .serviceDb(c.env)
          .from('channel_links')
          .select('telegram_chat_id, muted_until')
          .eq('user_id', c.var.userId)
          .maybeSingle(),
      ) as { telegram_chat_id: number | null; muted_until: string | null } | null;
      return c.json({
        available: !!(c.env.TG_BOT_TOKEN && c.env.TG_BOT_USERNAME),
        linked: !!row?.telegram_chat_id,
        mutedUntil: row?.muted_until ?? null,
      });
    })
    .post('/link-code', async (c) => {
      if (!c.env.TG_BOT_TOKEN || !c.env.TG_BOT_USERNAME)
        throw new AppError(503, 'telegram_unavailable', 'Telegram is not set up yet');
      const code = linkCode();
      const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();
      check(
        await deps
          .serviceDb(c.env)
          .from('channel_links')
          .upsert(
            { user_id: c.var.userId, link_code: code, link_code_expires_at: expiresAt },
            { onConflict: 'user_id' },
          ),
      );
      return c.json({
        code,
        expiresAt,
        url: `https://t.me/${c.env.TG_BOT_USERNAME}?start=${code}`,
      });
    })
    .delete('/', async (c) => {
      check(
        await deps
          .serviceDb(c.env)
          .from('channel_links')
          .update({ telegram_chat_id: null, muted_until: null })
          .eq('user_id', c.var.userId),
      );
      return c.body(null, 204);
    });

/** Public webhook. Telegram sends the secret in a header; anything else is rejected. */
export const telegramWebhook = (deps: Deps, asUser: (env: Env, userId: string) => AsUser) =>
  new Hono<AppEnv>().post('/', async (c) => {
    const secret = c.env.TG_WEBHOOK_SECRET;
    if (!secret || c.req.header('X-Telegram-Bot-Api-Secret-Token') !== secret)
      throw new AppError(401, 'unauthorized', 'Bad webhook secret');
    const tg = deps.telegram(c.env);
    const update = await c.req.json().catch(() => null);
    // Always 200 so Telegram does not retry an update we cannot handle.
    if (tg && update)
      await handleUpdate(
        { svc: deps.serviceDb(c.env), tg, asUser: (id) => asUser(c.env, id) },
        update,
      );
    return c.json({ ok: true });
  });
