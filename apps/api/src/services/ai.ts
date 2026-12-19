import * as v from 'valibot';
import type { GenericSchema } from 'valibot';
import {
  MealPlanOutput,
  OverBudgetOutput,
  ParseFoodOutput,
  WeeklySummaryOutput,
} from '@repsutra/shared/schemas';
import { scaleItems, sumItems, withinPct } from '@repsutra/shared';

export const SYSTEM_PROMPT = `You are the nutrition helper inside a gym app for users in India.
Rules:
- Use ONLY the numbers given in the input. Never invent or change calorie or macro targets.
- Prefer common Indian home foods that match diet_type (veg = no meat, fish or egg; egg = veg + eggs; nonveg = all).
- Give household units (roti, katori, glass, piece, tbsp) AND grams.
- Keep each meal simple: 2–4 items, ingredients easy to find in India.
- Reply with JSON only, exactly matching the schema in the user message. No extra keys, no prose outside JSON.`;

/** Any OpenAI-compatible chat provider. Swap the implementation to change vendors. */
export interface ChatProvider {
  chat(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  ): Promise<{ content: string; tokens: number }>;
}

export function xaiProvider(
  apiKey: string,
  model: string,
  fetcher: typeof fetch = fetch,
): ChatProvider {
  return {
    async chat(messages) {
      const res = await fetcher('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.4,
          response_format: { type: 'json_object' },
        }),
      });
      if (!res.ok) throw new Error(`xAI ${res.status}`);
      const j = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: { total_tokens?: number };
      };
      return {
        content: j.choices?.[0]?.message?.content ?? '',
        tokens: j.usage?.total_tokens ?? 0,
      };
    },
  };
}

const ITEM_SHAPE =
  '{ "food": string, "quantity": number, "unit": string, "grams": number, "kcal": number, "protein_g": number, "carbs_g": number, "fat_g": number }';
const MEAL_SHAPE = `{ "slot": string, "time": "HH:mm", "items": [${ITEM_SHAPE}], "total_kcal": number }`;

export interface AiResult<T> {
  data: T;
  tokens: number;
  fallback: boolean;
}

/** Ask, validate with valibot, retry once with the error appended, else return the fallback. */
async function ask<T>(
  provider: ChatProvider,
  user: string,
  schema: GenericSchema<unknown, T>,
  fallback: T,
  extraCheck?: (t: T) => string | null,
): Promise<AiResult<T>> {
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: user },
  ];
  let tokens = 0;
  let lastValid: T | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    let content = '';
    let problem: string;
    try {
      const r = await provider.chat(messages);
      tokens += r.tokens;
      content = r.content;
      const parsed = v.safeParse(schema, JSON.parse(content));
      if (parsed.success) {
        lastValid = parsed.output;
        problem = extraCheck?.(parsed.output) ?? '';
        if (!problem) return { data: parsed.output, tokens, fallback: false };
      } else {
        problem = parsed.issues
          .map((i) => `${i.path?.map((p) => String(p.key)).join('.') ?? ''}: ${i.message}`)
          .join('; ');
      }
    } catch (e) {
      problem = (e as Error).message;
      if (/xAI \d/.test(problem) && attempt === 0) continue;
    }
    messages.push(
      { role: 'assistant', content: content || '(no reply)' },
      {
        role: 'user',
        content: `That reply was invalid (${problem.slice(0, 300)}). Reply again with valid JSON only.`,
      },
    );
  }
  // Valid shape but failed a numeric check: hand it back so code can correct it (e.g. scale).
  if (lastValid !== undefined) return { data: lastValid, tokens, fallback: false };
  return { data: fallback, tokens, fallback: true };
}

export function createAiService(provider: ChatProvider) {
  return {
    parseFood(input: { text: string; diet_type: string }) {
      return ask(
        provider,
        `Job: estimate the foods in this meal description.\nInput: ${JSON.stringify(input)}\nSchema: { "items": [${ITEM_SHAPE.replace(' }', ', "confidence": number 0-1 }')}] }`,
        ParseFoodOutput,
        { items: [] },
      );
    },

    async mealPlan(input: {
      remaining: { kcal: number; protein_g: number; carbs_g: number; fat_g: number };
      slots: {
        slot: string;
        time: string;
        kcal_share: number;
        is_pre_workout: boolean;
        is_post_workout: boolean;
      }[];
      diet_type: string;
      eaten_today: string[];
      avoid?: string[];
    }) {
      const target = input.remaining.kcal;
      const r = await ask(
        provider,
        `Job: suggest meals for the remaining slots so the total is close to remaining.kcal.\nInput: ${JSON.stringify(input)}\nSchema: { "meals": [${MEAL_SHAPE}] }`,
        MealPlanOutput,
        { meals: [] },
        (out) => {
          const total = out.meals.reduce((a, m) => a + sumItems(m.items).kcal, 0);
          return withinPct(total, target, 0.1)
            ? null
            : `meals add up to ${Math.round(total)} kcal, must be within 10% of ${target}`;
        },
      );
      // Code owns the numbers: recompute totals, and scale proportionally if still off by > 10%.
      const totalNow = r.data.meals.reduce((a, m) => a + sumItems(m.items).kcal, 0);
      const factor = totalNow > 0 && !withinPct(totalNow, target, 0.1) ? target / totalNow : 1;
      const meals = r.data.meals.map((m) => {
        const items = factor === 1 ? m.items : scaleItems(m.items, sumItems(m.items).kcal * factor);
        return { ...m, items, total_kcal: sumItems(items).kcal };
      });
      return { ...r, data: { meals, scaled: factor !== 1 } };
    },

    overBudget(input: {
      kcal_over: number;
      extra_steps: number;
      remaining_slots: { slot: string; time: string }[];
      diet_type: string;
    }) {
      return ask(
        provider,
        `Job: the user is over today's calorie target. Write a neutral, encouraging message (max 2 sentences, no guilt) that mentions the extra_steps option, and suggest lighter versions of the remaining meals.\nInput: ${JSON.stringify(input)}\nSchema: { "message": string, "adjusted_meals": [${MEAL_SHAPE}] }`,
        OverBudgetOutput,
        {
          message:
            input.extra_steps > 0
              ? `You're about ${input.kcal_over} kcal over today. An extra ${input.extra_steps.toLocaleString('en-IN')} steps and a lighter dinner would balance most of it.`
              : `You're slightly over today. A lighter dinner is enough.`,
          adjusted_meals: [],
        },
      );
    },

    weeklySummary(stats: Record<string, unknown>) {
      return ask(
        provider,
        `Job: write a short weekly summary for this gym app user. Use ONLY numbers present in the input. Neutral and encouraging, no guilt.\nInput: ${JSON.stringify(stats)}\nSchema: { "wins": [3 short strings], "focus": [2 short strings] }`,
        WeeklySummaryOutput,
        {
          wins: ['You kept showing up this week.'],
          focus: ['Log meals and sleep daily for a fuller report.'],
        },
      );
    },
  };
}
export type AiService = ReturnType<typeof createAiService>;

/** sha256 of kind + canonical JSON (sorted keys). */
export async function inputHash(kind: string, input: unknown): Promise<string> {
  const canon = (x: unknown): unknown =>
    Array.isArray(x)
      ? x.map(canon)
      : x && typeof x === 'object'
        ? Object.fromEntries(
            Object.keys(x)
              .sort()
              .map((k) => [k, canon((x as Record<string, unknown>)[k])]),
          )
        : x;
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(kind + JSON.stringify(canon(input))),
  );
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
