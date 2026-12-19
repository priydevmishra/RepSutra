import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import type { Env } from '../src/env.ts';
import { createAiService, xaiProvider, type ChatProvider } from '../src/services/ai.ts';
import { fakeSupabase } from './fakeSupabase.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const env = {
  SUPABASE_URL: 'https://x',
  SUPABASE_ANON_KEY: 'a',
  ALLOWED_ORIGINS: '',
  LATEST_VERSION_CODE: '1',
  LATEST_APK_URL: '',
  AI_DAILY_LIMIT: '3',
} as Env;
let tables: Record<string, Record<string, unknown>[]>;
let replies: string[];
const chat = vi.fn<ChatProvider['chat']>(async () => ({
  content: replies.shift() ?? '{}',
  tokens: 100,
}));
const app = createApp({
  verifyToken: async () => ({ sub: A }),
  userDb: () => fakeSupabase(tables, A),
  serviceDb: () => fakeSupabase(tables, A),
  ai: () => createAiService({ chat }),
  telegram: () => null,
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const post = async (path: string, body: unknown): Promise<{ status: number; json: any }> => {
  const r = await app.request(
    `/v1${path}`,
    {
      method: 'POST',
      headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    env,
  );
  return { status: r.status, json: await r.json() };
};
const item = (food: string, kcal: number) => ({
  food,
  quantity: 1,
  unit: 'piece',
  grams: 100,
  kcal,
  protein_g: 5,
  carbs_g: 20,
  fat_g: 3,
});
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
// Meal planning skips today's past slots, so plan for tomorrow to be time-of-day independent.
const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
  new Date(Date.now() + 86_400_000),
);

beforeEach(() => {
  chat.mockClear();
  replies = [];
  tables = {
    profiles: [
      {
        user_id: A,
        sex: 'male',
        birth_year: 2005,
        height_cm: 175,
        activity_level: 'moderate',
        goal: 'cut',
        diet_type: 'veg',
        timezone: 'Asia/Kolkata',
        wake_time: '00:00:00',
        sleep_time: '23:59:00',
        gym_duration_min: 60,
        sleep_target_hours: 8,
      },
    ],
    body_metrics: [{ id: 'w', user_id: A, weight_kg: 70, measured_at: '2026-01-01T00:00:00Z' }],
  };
});

describe('parse-food', () => {
  it('returns validated items and caches per day', async () => {
    replies = [JSON.stringify({ items: [item('roti', 120), item('dal', 180)] })];
    const r = await post('/ai/parse-food', { text: '2 roti, 1 katori dal, curd' });
    expect(r.status).toBe(200);
    expect(r.json.items).toHaveLength(2);
    const again = await post('/ai/parse-food', { text: '2 roti, 1 katori dal, curd' });
    expect(again.json.cached).toBe(true);
    expect(chat).toHaveBeenCalledTimes(1);
    // Exactly the system prompt from the spec is sent.
    expect(chat.mock.calls[0]![0][0]!.content).toContain(
      'Never invent or change calorie or macro targets',
    );
  });

  it('retries once on invalid JSON, then falls back without crashing or caching', async () => {
    replies = ['not json', '{"items":[{"food":"x"}]}'];
    const r = await post('/ai/parse-food', { text: 'something odd' });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ items: [], fallback: true });
    expect(chat).toHaveBeenCalledTimes(2);
    expect(chat.mock.calls[1]![0].at(-1)!.content).toContain('invalid');
    expect(tables.ai_suggestions ?? []).toHaveLength(0);
  });

  it('uses a matching favourite without calling the AI', async () => {
    tables.food_favourites = [
      {
        id: 'f',
        user_id: A,
        name: 'Protein shake',
        kcal: 180,
        protein_g: 25,
        quantity: 1,
        unit: 'glass',
      },
    ];
    const r = await post('/ai/parse-food', { text: 'protein shake' });
    expect(r.json.fromFavourite).toBe(true);
    expect(chat).not.toHaveBeenCalled();
  });

  it('enforces the daily limit and the 500-char cap', async () => {
    for (let i = 0; i < 3; i++) {
      replies = [JSON.stringify({ items: [item('x', 100)] })];
      expect((await post('/ai/parse-food', { text: `meal ${i}` })).status).toBe(200);
    }
    const r = await post('/ai/parse-food', { text: 'meal 4' });
    expect(r.status).toBe(429);
    expect(r.json.error.code).toBe('ai_limit');
    expect((await post('/ai/parse-food', { text: 'x'.repeat(501) })).status).toBe(400);
  });
});

describe('meal plan + over budget', () => {
  it('scales the plan when the AI total is off by more than 10%', async () => {
    const off = JSON.stringify({
      meals: [{ slot: 'dinner', time: '21:00', items: [item('paneer', 300)], total_kcal: 300 }],
    });
    replies = [off, off];
    const r = await post('/ai/meal-plan', { date: tomorrow });
    expect(r.status).toBe(200);
    const total = r.json.meals.reduce(
      (a: number, m: { total_kcal: number }) => a + m.total_kcal,
      0,
    );
    expect(r.json.scaled).toBe(true);
    expect(total).toBeGreaterThan(2000); // nothing eaten: ~2230 kcal remaining
  });

  it('no AI call when within target', async () => {
    const r = await post('/ai/over-budget', { date: today });
    expect(r.json).toMatchObject({ extraSteps: 0, adjustedMeals: [] });
    expect(chat).not.toHaveBeenCalled();
  });

  it('over budget: steps from code, message from AI', async () => {
    tables.meal_logs = [
      {
        id: 'm',
        user_id: A,
        eaten_at: new Date().toISOString(),
        meal_slot: 'lunch',
        items: [],
        kcal: 2600,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
      },
    ];
    replies = [JSON.stringify({ message: 'A walk helps.', adjusted_meals: [] })];
    const r = await post('/ai/over-budget', { date: today });
    expect(r.json.extraSteps).toBe(5000);
    expect(r.json.kcalOver).toBe(370);
    expect(r.json.message).toBe('A walk helps.');
  });
});

describe('xai provider', () => {
  it('sends an OpenAI-compatible request', async () => {
    const f = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{}' } }],
            usage: { total_tokens: 42 },
          }),
        ),
    );
    const r = await xaiProvider('key', 'grok-x', f as unknown as typeof fetch).chat([
      { role: 'user', content: 'hi' },
    ]);
    expect(r).toEqual({ content: '{}', tokens: 42 });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.x.ai/v1/chat/completions');
    expect(JSON.parse(init.body as string)).toMatchObject({
      model: 'grok-x',
      temperature: 0.4,
      response_format: { type: 'json_object' },
    });
  });
});
