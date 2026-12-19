/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import type { Env } from '../src/env.ts';
import { createAiService, type ChatProvider } from '../src/services/ai.ts';
import { reminderText, runCron } from '../src/services/cron.ts';
import { parseCommand, type TelegramApi } from '../src/services/telegram.ts';
import { fakeSupabase } from './fakeSupabase.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const CHAT = 555;
const env = {
  SUPABASE_URL: 'https://x',
  SUPABASE_ANON_KEY: 'a',
  ALLOWED_ORIGINS: '',
  LATEST_VERSION_CODE: '1',
  LATEST_APK_URL: '',
  AI_DAILY_LIMIT: '10',
  TG_BOT_TOKEN: 't',
  TG_BOT_USERNAME: 'RepSutraBot',
  TG_WEBHOOK_SECRET: 's3cret',
} as Env;

let tables: Record<string, Record<string, any>[]>;
let replies: string[];
let sent: { chatId: number; text: string; opts?: any }[];
let edits: string[];
const chat = vi.fn<ChatProvider['chat']>(async () => ({
  content: replies.shift() ?? '{}',
  tokens: 50,
}));
const tg: TelegramApi = {
  send: async (chatId, text, opts) => (sent.push({ chatId, text, opts }), true),
  edit: async (_c, _m, text) => (edits.push(text), true),
  answerCallback: async () => true,
};
const deps = {
  verifyToken: async () => ({ sub: A }),
  userDb: () => fakeSupabase(tables, A),
  serviceDb: () =>
    fakeSupabase(tables, null, () => null, { weekly_stats: (a: any) => weeklyStats(a) }),
  ai: () => createAiService({ chat }),
  telegram: () => tg,
};
const app = createApp(deps);
const weeklyStats = (a: any) => ({
  week_start: a.p_week_start,
  training: { workouts_done: 3, workouts_planned: 4 },
  nutrition: { avg_kcal: 2100, target_kcal: a.p_target_kcal },
  sleep: { avg_hours: 7.1 },
});

const call = async (method: string, path: string, body?: unknown) => {
  const r = await app.request(
    `/v1${path}`,
    {
      method,
      headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
  return { status: r.status, json: (r.status === 204 ? null : await r.json()) as any };
};
const hook = (update: unknown, secret = 's3cret') =>
  app.request(
    '/v1/telegram/webhook',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret },
      body: JSON.stringify(update),
    },
    env,
  );
const msg = (text: string, id = 1) => ({ message: { message_id: id, chat: { id: CHAT }, text } });

beforeEach(() => {
  sent = [];
  edits = [];
  replies = [];
  chat.mockClear();
  tables = {
    profiles: [
      {
        user_id: A,
        sex: 'male',
        birth_year: 2005,
        height_cm: 175,
        activity_level: 'moderate',
        goal: 'cut',
        timezone: 'Asia/Kolkata',
        wake_time: '06:30:00',
        sleep_time: '23:00:00',
        gym_time: '18:00:00',
        gym_duration_min: 60,
        sleep_target_hours: 8,
        notify_channel: 'telegram',
        report_day: 7,
        report_time: '21:00:00',
        onboarded_at: '2026-12-01T00:00:00Z',
      },
    ],
    body_metrics: [{ id: 'w', user_id: A, weight_kg: 70, measured_at: '2026-12-01T00:00:00Z' }],
    channel_links: [],
  };
});

describe('parseCommand', () => {
  it.each([
    ['250', { kind: 'water', ml: 250 }],
    ['  500 ', { kind: 'water', ml: 500 }],
    ['ate 2 roti and dal', { kind: 'ate', text: '2 roti and dal' }],
    ['Had poha', { kind: 'ate', text: 'poha' }],
    ['/sleep', { kind: 'sleep' }],
    ['/wake', { kind: 'wake', time: null }],
    ['/wake 6:40', { kind: 'wake', time: '06:40' }],
    ['/wake 7.05am', { kind: 'wake', time: '07:05' }],
    ['/wake 12:30am', { kind: 'wake', time: '00:30' }],
    ['/today@RepSutraBot', { kind: 'today' }],
    ['/start ABCDEFGH2345', { kind: 'start', code: 'ABCDEFGH2345' }],
    ['/start', { kind: 'start', code: null }],
    ['hello', { kind: 'unknown' }],
  ])('%s', (text, out) => expect(parseCommand(text)).toEqual(out));

  it('rejects out-of-range water and bad times', () => {
    expect(parseCommand('5000').kind).toBe('invalid');
    expect(parseCommand('0').kind).toBe('invalid');
    expect(parseCommand('/wake 25:00').kind).toBe('invalid');
  });
});

describe('telegram linking and webhook', () => {
  it('rejects a wrong secret', async () => {
    expect((await hook(msg('250'), 'nope')).status).toBe(401);
    expect(sent).toHaveLength(0);
  });

  it('links with a fresh code, then logs water from a bare number', async () => {
    const lc = await call('POST', '/telegram/link-code');
    expect(lc.status).toBe(200);
    expect(lc.json.url).toBe(`https://t.me/RepSutraBot?start=${lc.json.code}`);
    expect(lc.json.code).toMatch(/^[A-Z2-9]{12}$/);

    expect((await hook(msg(`/start ${lc.json.code}`))).status).toBe(200);
    expect(sent.at(-1)!.text).toMatch(/^Linked/);
    expect(tables.channel_links![0]).toMatchObject({ telegram_chat_id: CHAT, link_code: null });
    expect((await call('GET', '/telegram')).json).toMatchObject({ linked: true, available: true });

    await hook(msg('250'));
    expect(tables.water_logs).toHaveLength(1);
    expect(tables.water_logs![0]).toMatchObject({ user_id: A, ml: 250 });
    expect(sent.at(-1)!.text).toBe('Logged 250 ml · 0.2 L today');
  });

  it('refuses an expired code and tells unlinked chats how to link', async () => {
    tables.channel_links!.push({
      user_id: A,
      link_code: 'OLDCODE12345',
      link_code_expires_at: new Date(Date.now() - 1000).toISOString(),
    });
    await hook(msg('/start OLDCODE12345'));
    expect(sent.at(-1)!.text).toMatch(/expired/);
    await hook(msg('250'));
    expect(sent.at(-1)!.text).toMatch(/Settings › Telegram/);
    expect(tables.water_logs ?? []).toHaveLength(0);
  });

  it('ate → estimate with Log/Cancel; Log stores the cached estimate', async () => {
    tables.channel_links!.push({ user_id: A, telegram_chat_id: CHAT });
    replies = [
      JSON.stringify({
        items: [
          {
            food: 'roti',
            quantity: 2,
            unit: 'piece',
            kcal: 240,
            protein_g: 7,
            carbs_g: 44,
            fat_g: 4,
          },
          {
            food: 'dal',
            quantity: 1,
            unit: 'katori',
            kcal: 180,
            protein_g: 9,
            carbs_g: 24,
            fat_g: 5,
          },
        ],
      }),
    ];
    await hook(msg('ate 2 roti and dal', 42));
    const est = sent.at(-1)!;
    expect(est.text).toContain('Total ≈ 420 kcal (est.)');
    expect(est.opts.buttons.map((b: any) => b.callback_data)).toEqual(['log', 'cancel']);
    expect(est.opts.replyTo).toBe(42);

    await hook({
      callback_query: {
        id: 'cb1',
        data: 'log',
        message: {
          message_id: 43,
          chat: { id: CHAT },
          reply_to_message: { message_id: 42, text: 'ate 2 roti and dal' },
        },
      },
    });
    expect(chat).toHaveBeenCalledTimes(1); // second parse came from the cache
    expect(tables.meal_logs).toHaveLength(1);
    expect(Number(tables.meal_logs![0]!.kcal)).toBe(420);
    expect(edits.at(-1)).toBe('Logged · 420 kcal (est.)');
  });

  it('/sleep then /wake logs a night; /stop mutes for the rest of the day', async () => {
    tables.channel_links!.push({ user_id: A, telegram_chat_id: CHAT });
    tables.sleep_logs = [
      {
        id: 's1',
        user_id: A,
        sleep_start: new Date(Date.now() - 7 * 3_600_000).toISOString(),
        sleep_end: null,
        local_date: null,
        source: 'telegram',
      },
    ];
    await hook(msg('/wake'));
    expect(sent.at(-1)!.text).toBe('Morning. You slept 7.0 h.');
    await hook(msg('/stop'));
    expect(Date.parse(tables.channel_links![0]!.muted_until)).toBeGreaterThan(Date.now());
  });
});

describe('server reminders', () => {
  it('creates rows for Telegram users from the toggles and removes them for local', async () => {
    const prefs = {
      workout: true,
      meals: false,
      water: true,
      bedtime: true,
      morningBrief: true,
      eveningSummary: true,
    };
    const r = await call('PUT', '/me/reminders', prefs);
    expect(r.json.count).toBeGreaterThan(5);
    const rows = tables.reminders!;
    expect(rows.find((x) => x.type === 'morning_brief')).toMatchObject({
      local_time: '06:45',
      enabled: true,
    });
    expect(rows.find((x) => x.type === 'pre_meal')!.enabled).toBe(false);
    expect(rows.every((x) => Date.parse(x.next_fire_at) > Date.now())).toBe(true);

    // A time change keeps the toggles.
    await call('PUT', '/me', { wakeTime: '07:00' });
    expect(tables.reminders!.find((x) => x.type === 'morning_brief')!.local_time).toBe('07:15');
    expect(tables.reminders!.find((x) => x.type === 'pre_meal')!.enabled).toBe(false);

    await call('PUT', '/me', { notifyChannel: 'local' });
    expect(tables.reminders).toHaveLength(0);
  });
});

describe('cron', () => {
  // Wednesday 2026-12-16 07:00 IST = 01:30Z
  const now = new Date('2026-12-16T01:30:00.000Z');
  const due = (type: string, local: string, at: string) => ({
    id: `r-${type}`,
    user_id: A,
    type,
    local_time: `${local}:00`,
    enabled: true,
    next_fire_at: at,
  });
  beforeEach(() => {
    tables.channel_links!.push({ user_id: A, telegram_chat_id: CHAT });
    tables.gyms = [{ id: 'g1', user_id: A, is_active: true }];
    tables.workout_templates = [
      {
        id: 't3',
        user_id: A,
        gym_id: 'g1',
        iso_weekday: 3,
        name: 'Chest + triceps',
        is_rest_day: false,
      },
    ];
    tables.weekly_reports = [];
  });

  it('sends due reminders once, in one message per chat, and moves next_fire_at', async () => {
    tables.reminders = [
      due('morning_brief', '06:45', '2026-12-16T01:15:00.000Z'),
      due('water', '07:00', '2026-12-16T01:30:00.000Z'),
      due('bedtime', '22:30', '2026-12-16T17:00:00.000Z'), // not due yet
    ];
    tables.water_logs = [{ id: 'w1', user_id: A, ml: 500, logged_at: '2026-12-16T01:00:00Z' }];
    const r1 = await runCron(deps, env, now);
    expect(r1).toMatchObject({ due: 2, sent: 2 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.text).toContain('Good morning · Chest + triceps today · Breakfast');
    expect(sent[0]!.text).toContain('0.5 L so far');
    expect(tables.notification_log).toHaveLength(2);
    expect(tables.reminders!.find((x) => x.type === 'morning_brief')!.next_fire_at).toBe(
      '2026-12-17T01:15:00.000Z',
    );

    // Same slot again (e.g. a retried run) → nothing new is sent.
    tables.reminders!.find((x) => x.type === 'morning_brief')!.next_fire_at =
      '2026-12-16T01:15:00.000Z';
    const r2 = await runCron(deps, env, now);
    expect(r2.sent).toBe(0);
    expect(sent).toHaveLength(1);
  });

  it('skips muted users, rest-day gym reminders and stale slots', async () => {
    tables.workout_templates = []; // rest day
    tables.reminders = [due('workout', '17:45', '2026-12-16T01:00:00.000Z')];
    expect((await runCron(deps, env, now)).sent).toBe(0);
    expect(tables.notification_log![0]!.status).toBe('rest_day');

    tables.reminders = [due('bedtime', '22:30', '2026-12-15T17:00:00.000Z')];
    await runCron(deps, env, now);
    expect(tables.notification_log!.at(-1)!.status).toBe('stale');

    tables.channel_links![0]!.muted_until = '2026-12-16T18:30:00Z';
    tables.reminders = [due('water', '07:00', '2026-12-16T01:30:00.000Z')];
    await runCron(deps, env, now);
    expect(tables.notification_log!.at(-1)!.status).toBe('muted');
    expect(sent).toHaveLength(0);
  });

  it('builds the weekly report after Sunday 21:00 local, once', async () => {
    tables.reminders = [];
    replies = [JSON.stringify({ wins: ['3 workouts'], focus: ['Sleep 7 h+'] })];
    const sun = new Date('2026-12-20T15:45:00Z'); // 21:15 IST Sunday
    expect((await runCron(deps, env, new Date('2026-12-20T15:00:00Z'))).reports).toBe(0); // 20:30
    expect((await runCron(deps, env, sun)).reports).toBe(1);
    expect(tables.weekly_reports![0]).toMatchObject({
      user_id: A,
      week_start: '2026-12-14',
      ai_summary: { wins: ['3 workouts'], focus: ['Sleep 7 h+'] },
    });
    expect(tables.weekly_reports![0]!.stats.nutrition.target_kcal).toBeGreaterThan(1000);
    expect(sent.at(-1)!.text).toMatch(/weekly report is ready: 3\/4 workouts/);
    expect((await runCron(deps, env, sun)).reports).toBe(0);
  });

  it('reminder texts carry units and no exclamation marks', () => {
    const day = { kcalIn: 2150, waterMl: 2650, kcalBurned: 410 };
    const t = reminderText('evening_summary', { templateName: null, breakfast: null, day });
    expect(t).toBe('Today: 2,150 kcal in · 2.6 L water · 410 kcal burned (est.)');
    expect(t).not.toContain('!');
  });
});

describe('reports and training routes', () => {
  it('regenerates a week and lists it', async () => {
    replies = [JSON.stringify({ wins: ['a'], focus: ['b'] })];
    expect((await call('POST', '/reports/2026-12-15/regenerate')).status).toBe(400); // Tuesday
    const r = await call('POST', '/reports/2026-12-07/regenerate');
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ weekStart: '2026-12-07', aiSummary: { wins: ['a'] } });
    const list = await call('GET', '/reports');
    expect(list.json.map((x: any) => x.weekStart)).toEqual(['2026-12-07']);
    expect((await call('GET', '/reports/2026-12-07')).json.stats.training.workouts_done).toBe(3);
    expect((await call('GET', '/reports/2026-11-30')).status).toBe(404);
  });

  it('summarises training volume and PRs', async () => {
    const d = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();
    tables.exercises = [{ id: 'bench', name: 'Bench press', primary_muscles: ['chest'] }];
    tables.set_logs = [
      { id: '1', user_id: A, exercise_id: 'bench', reps: 8, weight_kg: 60, logged_at: d(70) },
      { id: '2', user_id: A, exercise_id: 'bench', reps: 8, weight_kg: 62.5, logged_at: d(0) },
    ];
    tables.workout_sessions = [{ id: 's', user_id: A, status: 'done', started_at: d(0) }];
    const r = await call('GET', '/training?weeks=4');
    expect(r.json.volume).toEqual([{ muscle: 'chest', thisWeek: 500, lastWeek: 0 }]);
    expect(r.json.workoutsPerWeek).toHaveLength(4);
    expect(r.json.workoutsPerWeek.at(-1).count).toBe(1);
    expect(r.json.prs).toMatchObject([
      { exerciseId: 'bench', weightKg: 62.5, name: 'Bench press' },
    ]);
  });
});
