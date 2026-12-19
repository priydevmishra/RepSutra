import type { SupabaseClient } from '@supabase/supabase-js';
import { dayBounds, localClock, localDate, shareCode, sumItems, zonedTime } from '@repsutra/shared';
import type { AsUser } from '../app.ts';
import { check } from '../lib/errors.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */

// ───────────────────────────── Bot API client ─────────────────────────────

export interface InlineButton {
  text: string;
  callback_data: string;
}

export interface TelegramApi {
  send(
    chatId: number,
    text: string,
    opts?: { replyTo?: number; buttons?: InlineButton[] },
  ): Promise<boolean>;
  edit(chatId: number, messageId: number, text: string): Promise<boolean>;
  answerCallback(id: string, text?: string): Promise<boolean>;
}

/** Plain fetch against the Bot API (no SDK). Returns false instead of throwing. */
export function telegramApi(token: string, f: typeof fetch = fetch): TelegramApi {
  const call = async (method: string, body: Record<string, unknown>) => {
    try {
      const r = await f(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) console.log(JSON.stringify({ tg: method, status: r.status }));
      return r.ok;
    } catch (e) {
      console.log(JSON.stringify({ tg: method, err: String(e) }));
      return false;
    }
  };
  return {
    send: (chatId, text, o) =>
      call('sendMessage', {
        chat_id: chatId,
        text,
        ...(o?.replyTo
          ? { reply_parameters: { message_id: o.replyTo, allow_sending_without_reply: true } }
          : {}),
        ...(o?.buttons ? { reply_markup: { inline_keyboard: [o.buttons] } } : {}),
      }),
    edit: (chatId, messageId, text) =>
      call('editMessageText', { chat_id: chatId, message_id: messageId, text }),
    answerCallback: (id, text) =>
      call('answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) }),
  };
}

// ───────────────────────────── Commands ─────────────────────────────

export type Command =
  | { kind: 'water'; ml: number }
  | { kind: 'ate'; text: string }
  | { kind: 'start'; code: string | null }
  | { kind: 'sleep' }
  | { kind: 'wake'; time: string | null }
  | { kind: 'today' | 'summary' | 'suggest' | 'done' | 'stop' | 'help' }
  | { kind: 'invalid'; reason: string }
  | { kind: 'unknown' };

/** Pure parser for the bot's small command set (§14). */
export function parseCommand(raw: string): Command {
  const text = raw.trim();
  if (/^\d{1,5}$/.test(text)) {
    const ml = Number(text);
    return ml >= 1 && ml <= 3000
      ? { kind: 'water', ml }
      : { kind: 'invalid', reason: 'Send water in ml, between 1 and 3000.' };
  }
  const ate = /^(?:ate|had)\s+(.+)$/is.exec(text);
  if (ate) {
    const t = ate[1]!.trim();
    return t.length > 500
      ? { kind: 'invalid', reason: 'That is a bit long. Keep it under 500 characters.' }
      : { kind: 'ate', text: t };
  }
  const m = /^\/([a-z]+)(?:@\w+)?(?:\s+(.*))?$/is.exec(text);
  if (!m) return { kind: 'unknown' };
  const cmd = m[1]!.toLowerCase();
  const arg = (m[2] ?? '').trim();
  switch (cmd) {
    case 'start':
      return { kind: 'start', code: /^[A-Za-z0-9_-]{4,64}$/.test(arg) ? arg : null };
    case 'sleep':
      return { kind: 'sleep' };
    case 'wake': {
      if (!arg) return { kind: 'wake', time: null };
      const t = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i.exec(arg);
      if (!t) return { kind: 'invalid', reason: 'Use a time like /wake 6:40' };
      let h = Number(t[1]);
      const min = Number(t[2]);
      const ap = t[3]?.toLowerCase();
      if (ap === 'pm' && h < 12) h += 12;
      if (ap === 'am' && h === 12) h = 0;
      if (h > 23 || min > 59) return { kind: 'invalid', reason: 'Use a time like /wake 6:40' };
      return {
        kind: 'wake',
        time: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      };
    }
    case 'today':
    case 'summary':
    case 'suggest':
    case 'done':
    case 'stop':
    case 'help':
      return { kind: cmd };
    default:
      return { kind: 'unknown' };
  }
}

export const HELP = [
  'What I understand:',
  '250 → log 250 ml water',
  'ate 2 roti and dal → estimate and log a meal',
  "/sleep → going to sleep · /wake or /wake 6:40 → I'm up",
  "/today → today's plan · /summary → today's totals",
  '/suggest → next meal idea · /done → finish your workout',
  '/stop → mute reminders for today',
].join('\n');

const LINK_HELP =
  'Open RepSutra › Settings › Telegram and tap "Link Telegram" to connect this chat.';

const fmt = (n: number) => Math.round(n).toLocaleString('en-IN');
const litres = (ml: number) => (Math.floor(ml / 100) / 10).toFixed(1);

/** Link code shown in the app; valid for a Telegram deep link (`?start=`). */
export const linkCode = () => shareCode() + shareCode();

// ───────────────────────────── Update handling ─────────────────────────────

export interface BotContext {
  svc: SupabaseClient;
  tg: TelegramApi;
  /** In-process call of the user routes as the linked user. */
  asUser: (userId: string) => AsUser;
  now?: Date;
}

async function json(r: Response): Promise<any> {
  return r.json().catch(() => ({}));
}
const errMsg = (b: any, fallback: string) => b?.error?.message ?? fallback;

function itemLines(items: any[]): string {
  return items.map((i) => `• ${i.quantity} ${i.unit} ${i.food} — ${fmt(i.kcal)} kcal`).join('\n');
}

async function userForChat(svc: SupabaseClient, chatId: number) {
  return check(
    await svc
      .from('channel_links')
      .select('user_id, muted_until')
      .eq('telegram_chat_id', chatId)
      .maybeSingle(),
  ) as { user_id: string } | null;
}

async function link(ctx: BotContext, chatId: number, code: string, now: Date) {
  const row = check(
    await ctx.svc.from('channel_links').select('*').eq('link_code', code).maybeSingle(),
  ) as any;
  if (!row || !row.link_code_expires_at || Date.parse(row.link_code_expires_at) < now.getTime())
    return 'That code has expired. Get a new one in RepSutra › Settings › Telegram.';
  // One chat belongs to one account: free it from any earlier link first.
  check(
    await ctx.svc
      .from('channel_links')
      .update({ telegram_chat_id: null })
      .eq('telegram_chat_id', chatId),
  );
  check(
    await ctx.svc
      .from('channel_links')
      .update({ telegram_chat_id: chatId, link_code: null, link_code_expires_at: null })
      .eq('user_id', row.user_id),
  );
  return `Linked to RepSutra. Reply with a number like 250 to log water.\n\n${HELP}`;
}

/** Closest meal slot of today's timeline to the current time, for meals logged by chat. */
function slotNow(today: any, tz: string, now: Date): string {
  const meals = (today?.timeline ?? []).filter((s: any) => s.kind === 'meal');
  if (!meals.length) return 'snack';
  const [h, m] = localClock(tz, now).split(':').map(Number);
  const cur = h! * 60 + m!;
  const dist = (s: any) => {
    const [sh, sm] = String(s.time).split(':').map(Number);
    return Math.abs(sh! * 60 + sm! - cur);
  };
  return meals.reduce((a: any, b: any) => (dist(b) < dist(a) ? b : a)).slot;
}

async function run(ctx: BotContext, userId: string, cmd: Command, now: Date): Promise<string> {
  const call = ctx.asUser(userId);
  switch (cmd.kind) {
    case 'water': {
      const r = await call('/water', {
        method: 'POST',
        body: JSON.stringify({ id: crypto.randomUUID(), ml: cmd.ml, loggedAt: now.toISOString() }),
      });
      if (!r.ok) return errMsg(await json(r), 'Could not log that.');
      const day = await json(await call('/water'));
      return `Logged ${cmd.ml} ml · ${litres(day.totalMl ?? cmd.ml)} L today`;
    }
    case 'sleep': {
      const r = await call('/sleep/start', {
        method: 'POST',
        body: JSON.stringify({ at: now.toISOString(), source: 'telegram' }),
      });
      return r.ok
        ? 'Good night. Send /wake when you are up.'
        : errMsg(await json(r), 'Could not log that.');
    }
    case 'wake': {
      let at = now;
      if (cmd.time) {
        const me = await json(await call('/me'));
        const tz = me.profile?.timezone ?? 'Asia/Kolkata';
        at = zonedTime(tz, localDate(tz, now), cmd.time);
        if (at.getTime() > now.getTime())
          return 'That time is still ahead. Send /wake when you are up.';
      }
      const r = await call('/sleep/end', {
        method: 'POST',
        body: JSON.stringify({ at: at.toISOString(), source: 'telegram' }),
      });
      const b = await json(r);
      if (!r.ok)
        return r.status === 400 && /open sleep/i.test(errMsg(b, ''))
          ? 'No bedtime logged. Send /sleep at bedtime, or add last night in the app.'
          : errMsg(b, 'Could not log that.');
      const hours = (Date.parse(b.end) - Date.parse(b.start)) / 3_600_000;
      return `Morning. You slept ${hours.toFixed(1)} h.`;
    }
    case 'today': {
      const t = await json(await call('/today'));
      const lines: string[] = [];
      if (t.template && !t.template.isRestDay && t.template.exercises?.length) {
        const names = new Map((t.exercises ?? []).map((e: any) => [e.id, e.name]));
        lines.push(`${t.template.name} · ${t.template.exercises.length} exercises`);
        for (const e of t.template.exercises)
          lines.push(
            `• ${names.get(e.exerciseId) ?? e.exerciseId} ${e.sets}×${e.repsMin}-${e.repsMax}`,
          );
      } else lines.push('Rest day');
      const meals = (t.timeline ?? []).filter((s: any) => s.kind !== 'water');
      if (meals.length)
        lines.push('', meals.map((s: any) => `${s.time} ${s.slot.replace('_', '-')}`).join(' · '));
      return lines.join('\n');
    }
    case 'summary': {
      const t = await json(await call('/today'));
      const x = t.totals ?? {};
      const g = t.targets;
      return [
        `Today: ${fmt(x.kcalIn ?? 0)}${g ? ` / ${fmt(g.kcal)}` : ''} kcal`,
        `Protein ${fmt(x.proteinG ?? 0)}${g ? ` / ${fmt(g.proteinG)}` : ''} g`,
        `Water ${litres(x.waterMl ?? 0)}${g ? ` / ${litres(g.waterMl)}` : ''} L`,
        `Burned ${fmt(x.kcalBurned ?? 0)} kcal (est.)`,
      ].join(' · ');
    }
    case 'suggest': {
      const t = await json(await call('/today'));
      const r = await call('/ai/meal-plan', {
        method: 'POST',
        body: JSON.stringify({ date: t.date }),
      });
      const b = await json(r);
      if (!r.ok) return errMsg(b, 'Could not suggest a meal right now.');
      const meal = b.meals?.[0];
      if (!meal) return b.message ?? 'Nothing left to plan for today.';
      const kcal = sumItems(meal.items).kcal;
      return `Next: ${meal.slot.replace('_', '-')} at ${meal.time}\n${itemLines(meal.items)}\n≈ ${fmt(kcal)} kcal (est.)`;
    }
    case 'done': {
      const s = check(
        await ctx.svc
          .from('workout_sessions')
          .select('id, started_at')
          .eq('user_id', userId)
          .eq('status', 'active')
          .order('started_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as any;
      if (!s) return 'No workout in progress.';
      const r = await call(`/sessions/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ endedAt: now.toISOString(), status: 'done' }),
      });
      const b = await json(r);
      if (!r.ok) return errMsg(b, 'Could not finish the workout.');
      return `Done! ${Math.round(b.activeMinutes ?? 0)} min · ≈ ${fmt(b.kcalBurned ?? 0)} kcal burned (est.)`;
    }
    case 'stop': {
      const me = await json(await call('/me'));
      const tz = me.profile?.timezone ?? 'Asia/Kolkata';
      const until = dayBounds(tz, localDate(tz, now)).end;
      check(
        await ctx.svc
          .from('channel_links')
          .update({ muted_until: until.toISOString() })
          .eq('user_id', userId),
      );
      return 'Reminders muted for today. They start again tomorrow.';
    }
    case 'help':
    case 'start':
      return HELP;
    case 'invalid':
      return cmd.reason;
    default:
      return 'Not sure what that means. /help lists what I understand.';
  }
}

async function estimate(ctx: BotContext, userId: string, text: string) {
  const r = await ctx.asUser(userId)('/ai/parse-food', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  return { ok: r.ok, body: await json(r) };
}

/** Handle one Telegram update. Never throws: the webhook must always answer 200. */
export async function handleUpdate(ctx: BotContext, update: any): Promise<void> {
  const now = ctx.now ?? new Date();
  try {
    const cq = update?.callback_query;
    if (cq) return await handleCallback(ctx, cq, now);
    const msg = update?.message;
    if (!msg?.chat?.id || typeof msg.text !== 'string') return;
    const chatId: number = msg.chat.id;
    const cmd = parseCommand(msg.text);

    if (cmd.kind === 'start' && cmd.code) {
      await ctx.tg.send(chatId, await link(ctx, chatId, cmd.code, now));
      return;
    }
    const user = await userForChat(ctx.svc, chatId);
    if (!user) {
      await ctx.tg.send(chatId, LINK_HELP);
      return;
    }
    if (cmd.kind === 'ate') {
      const { ok, body } = await estimate(ctx, user.user_id, cmd.text);
      if (!ok || !body.items?.length) {
        await ctx.tg.send(
          chatId,
          ok ? 'I could not recognise any food in that.' : errMsg(body, 'Could not estimate that.'),
        );
        return;
      }
      const kcal = sumItems(body.items).kcal;
      await ctx.tg.send(chatId, `${itemLines(body.items)}\nTotal ≈ ${fmt(kcal)} kcal (est.)`, {
        replyTo: msg.message_id,
        buttons: [
          { text: 'Log', callback_data: 'log' },
          { text: 'Cancel', callback_data: 'cancel' },
        ],
      });
      return;
    }
    await ctx.tg.send(chatId, await run(ctx, user.user_id, cmd, now));
  } catch (e) {
    console.log(JSON.stringify({ tg: 'update_failed', err: String(e) }));
  }
}

async function handleCallback(ctx: BotContext, cq: any, now: Date) {
  const chatId: number | undefined = cq.message?.chat?.id;
  const messageId: number | undefined = cq.message?.message_id;
  if (!chatId || !messageId) return void (await ctx.tg.answerCallback(cq.id));
  if (cq.data === 'cancel') {
    await ctx.tg.edit(chatId, messageId, 'Cancelled.');
    return void (await ctx.tg.answerCallback(cq.id));
  }
  const user = await userForChat(ctx.svc, chatId);
  const original = parseCommand(String(cq.message?.reply_to_message?.text ?? ''));
  if (cq.data !== 'log' || !user || original.kind !== 'ate') {
    return void (await ctx.tg.answerCallback(cq.id, 'That estimate has expired.'));
  }
  // Same text, same day → the cached estimate, so the logged numbers match what was shown.
  const { ok, body } = await estimate(ctx, user.user_id, original.text);
  if (!ok || !body.items?.length) {
    return void (await ctx.tg.answerCallback(cq.id, 'Could not log that.'));
  }
  const call = ctx.asUser(user.user_id);
  const me = await json(await call('/me'));
  const today = await json(await call('/today'));
  const tz = me.profile?.timezone ?? 'Asia/Kolkata';
  const r = await call('/meals', {
    method: 'POST',
    body: JSON.stringify({
      id: crypto.randomUUID(),
      eatenAt: now.toISOString(),
      mealSlot: slotNow(today, tz, now),
      description: original.text,
      items: body.items,
      source: body.fromFavourite ? 'favourite' : 'ai_parsed',
    }),
  });
  if (!r.ok) return void (await ctx.tg.answerCallback(cq.id, 'Could not log that.'));
  await ctx.tg.edit(chatId, messageId, `Logged · ${fmt(sumItems(body.items).kcal)} kcal (est.)`);
  await ctx.tg.answerCallback(cq.id, 'Logged');
}
