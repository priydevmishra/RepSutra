import type { Slot } from '../types.ts';
import { fromMinutes, toMinutes } from './time.ts';

interface Meal {
  t: number;
  slot: string;
  pre?: boolean;
  post?: boolean;
  fixed?: boolean;
}

const COLLIDE = 90;
const round15 = (m: number) => Math.round(m / 15) * 15;

/** Day plan of meals, gym and water slots (§12.1). Times are local "HH:mm". */
export function dayTimeline(p: {
  wake: string;
  sleep: string;
  gymTime?: string | null;
  gymMinutes: number;
  mealsPerDay?: number;
}): Slot[] {
  const mealsPerDay = p.mealsPerDay ?? 4;
  const wake = toMinutes(p.wake);
  let sleep = toMinutes(p.sleep);
  if (sleep <= wake) sleep += 1440;
  const lastMealLimit = sleep - 120;

  let gym: number | null = null;
  if (p.gymTime) {
    gym = toMinutes(p.gymTime);
    if (gym < wake) gym += 1440;
  }

  const meals: Meal[] = [{ t: wake + 45, slot: 'breakfast', fixed: true }];

  if (gym != null) {
    const pre = gym - 75;
    const post = gym + p.gymMinutes + 45;
    const breakfast = meals[0]!;
    if (pre < breakfast.t + COLLIDE) {
      // Morning gym: breakfast doubles as the pre-workout meal.
      breakfast.pre = true;
      if (breakfast.t > gym - 30) breakfast.t = Math.max(wake + 15, gym - 45);
    } else {
      meals.push({ t: pre, slot: 'pre_workout', pre: true, fixed: true });
    }
    meals.push({ t: post, slot: 'post_workout', post: true, fixed: true });
  }

  meals.sort((a, b) => a.t - b.t);
  const last = meals[meals.length - 1]!;
  if (lastMealLimit - last.t >= COLLIDE) meals.push({ t: lastMealLimit, slot: 'dinner' });

  // Distribute the remaining meals across gaps so the smallest segment is as large as possible.
  const missing = Math.max(0, mealsPerDay - meals.length);
  if (missing > 0) {
    const gaps = meals.slice(0, -1).map((m, i) => ({ i, len: meals[i + 1]!.t - m.t, n: 0 }));
    for (let k = 0; k < missing; k++) {
      let best: (typeof gaps)[number] | undefined;
      for (const g of gaps) {
        const seg = g.len / (g.n + 2);
        if (seg >= COLLIDE && (!best || seg > best.len / (best.n + 2))) best = g;
      }
      if (!best) break;
      best.n++;
    }
    const extra: Meal[] = [];
    for (const g of gaps) {
      const start = meals[g.i]!.t;
      for (let j = 1; j <= g.n; j++) extra.push({ t: start + (g.len * j) / (g.n + 1), slot: '' });
    }
    meals.push(...extra);
    meals.sort((a, b) => a.t - b.t);
  }

  // Name the unnamed ones: the one closest to 13:00 (11:00–15:30) is lunch, others snacks.
  const unnamed = meals.filter((m) => !m.slot);
  const lunch = unnamed
    .filter((m) => m.t % 1440 >= 660 && m.t % 1440 <= 930)
    .sort((a, b) => Math.abs((a.t % 1440) - 780) - Math.abs((b.t % 1440) - 780))[0];
  if (lunch && !meals.some((m) => m.slot === 'lunch')) lunch.slot = 'lunch';
  let snack = 0;
  for (const m of meals) if (!m.slot) m.slot = snack++ === 0 ? 'snack' : `snack_${snack}`;

  // Calorie shares.
  const hasPre = meals.some((m) => m.pre);
  const hasPost = meals.some((m) => m.post);
  const gymDay = gym != null;
  const fixedShare = gymDay ? (hasPre ? 0.2 : 0) + (hasPost ? 0.3 : 0) : 0;
  const others = meals.filter((m) => !gymDay || (!m.pre && !m.post));
  const otherShare = others.length ? (1 - fixedShare) / others.length : 0;

  const slots: Slot[] = meals.map((m) => ({
    kind: 'meal',
    slot: m.slot,
    time: fromMinutes(m.fixed ? m.t : round15(m.t)),
    kcalShare: gymDay && m.pre ? 0.2 : gymDay && m.post ? 0.3 : round3(otherShare),
    ...(m.pre ? { isPreWorkout: true } : {}),
    ...(m.post ? { isPostWorkout: true } : {}),
  }));

  if (gym != null) slots.push({ kind: 'gym', slot: 'gym', time: fromMinutes(gym) });

  // Water: every 2 h from wake + 30 to sleep − 60, plus gym − 120.
  const water: number[] = [];
  for (let t = wake + 30; t <= sleep - 60; t += 120) water.push(t);
  if (gym != null) {
    const g = gym - 120;
    if (g > wake && !water.some((w) => Math.abs(w - g) < 30)) water.push(g);
  }
  water.sort((a, b) => a - b);
  for (const w of water) slots.push({ kind: 'water', slot: 'water', time: fromMinutes(w) });

  return slots.sort((a, b) => sortKey(a.time, wake) - sortKey(b.time, wake));
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const sortKey = (time: string, wake: number) => {
  const m = toMinutes(time);
  return m < wake ? m + 1440 : m;
};
