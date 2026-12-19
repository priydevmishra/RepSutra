import type { SupabaseClient } from '@supabase/supabase-js';
import {
  dayBounds,
  dayTimeline,
  dueReportWeek,
  GYM_DAY_TYPES,
  isoWeekday,
  localDate,
  nextLocalOccurrence,
  type ServerReminderType,
} from '@repsutra/shared';
import type { Deps, Env } from '../env.ts';
import { check } from '../lib/errors.ts';
import { toProfile } from './mappers.ts';
import { generateReport } from './report.ts';
import type { TelegramApi } from './telegram.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

/** Free Workers plan: 50 subrequests per invocation. Keep a margin. */
const BUDGET = 45;
const MAX_REMINDERS = 20;
const MAX_REPORTS = 5;
/** A reminder found more than this late (cron outage) is skipped, not sent at a wrong time. */
const STALE_MS = 2 * 3_600_000;
const COST_PER_REPORT = 9;

const fmt = (n: number) => Math.round(n).toLocaleString('en-IN');
const litres = (ml: number) => (Math.floor(ml / 100) / 10).toFixed(1);

export interface DayNumbers {
  kcalIn: number;
  waterMl: number;
  kcalBurned: number;
}

/** Reminder text from data the cron already loaded (no extra queries per reminder). */
export function reminderText(
  type: ServerReminderType,
  d: { templateName: string | null; breakfast: string | null; day: DayNumbers },
): string {
  switch (type) {
    case 'morning_brief':
      return [
        'Good morning',
        d.templateName ? `${d.templateName} today` : 'Rest day',
        d.breakfast && `Breakfast ${d.breakfast}`,
      ]
        .filter(Boolean)
        .join(' · ');
    case 'pre_meal':
      return 'Pre-workout meal now: something light with carbs';
    case 'workout':
      return `${d.templateName ?? 'Workout'} in 15 min`;
    case 'post_meal':
      return 'Post-workout meal: 30 g+ protein';
    case 'water':
      return `Time for water · ${litres(d.day.waterMl)} L so far. Reply with ml to log, e.g. 250`;
    case 'bedtime':
      return 'Wind down. Send /sleep when you go to bed.';
    case 'evening_summary':
      return `Today: ${fmt(d.day.kcalIn)} kcal in · ${litres(d.day.waterMl)} L water · ${fmt(d.day.kcalBurned)} kcal burned (est.)`;
  }
}

export interface CronResult {
  due: number;
  sent: number;
  skipped: number;
  reports: number;
}

/** One cron run (§12.3). Never throws for one bad row; logs and moves on. */
export async function runCron(deps: Deps, env: Env, now = new Date()): Promise<CronResult> {
  const svc = deps.serviceDb(env);
  const tg = deps.telegram(env);
  let used = 0;
  const q = async <T>(p: PromiseLike<{ data: T; error: any }>) => {
    used++;
    return check(await p);
  };
  const result: CronResult = { due: 0, sent: 0, skipped: 0, reports: 0 };

  // 1. Due reminders. This query also keeps the free Supabase project from pausing.
  const due = ((await q(
    svc
      .from('reminders')
      .select('*')
      .eq('enabled', true)
      .lte('next_fire_at', now.toISOString())
      .order('next_fire_at')
      .limit(MAX_REMINDERS),
  )) ?? []) as Row[];
  result.due = due.length;

  if (due.length) {
    const userIds = [...new Set(due.map((r) => r.user_id as string))];
    const [links, profiles, gyms] = await Promise.all([
      q(svc.from('channel_links').select('*').in('user_id', userIds)),
      q(svc.from('profiles').select('*').in('user_id', userIds)),
      q(
        svc
          .from('gyms')
          .select('id, user_id, is_active')
          .in('user_id', userIds)
          .eq('is_active', true),
      ),
    ]);
    const linkBy = new Map(((links ?? []) as Row[]).map((l) => [l.user_id, l]));
    const profileBy = new Map(((profiles ?? []) as Row[]).map((p) => [p.user_id, toProfile(p)]));
    const gymIds = ((gyms ?? []) as Row[]).map((g) => g.id);
    const templates = gymIds.length
      ? (((await q(
          svc
            .from('workout_templates')
            .select('user_id, gym_id, iso_weekday, name, is_rest_day')
            .in('gym_id', gymIds),
        )) ?? []) as Row[])
      : [];

    // Day numbers only for types that show them.
    const needDay = due.some((r) => r.type === 'water' || r.type === 'evening_summary');
    const since = new Date(now.getTime() - 36 * 3_600_000).toISOString();
    const [meals, water, sessions] = needDay
      ? await Promise.all([
          q(
            svc
              .from('meal_logs')
              .select('user_id, kcal, eaten_at')
              .in('user_id', userIds)
              .gte('eaten_at', since),
          ),
          q(
            svc
              .from('water_logs')
              .select('user_id, ml, logged_at')
              .in('user_id', userIds)
              .gte('logged_at', since),
          ),
          q(
            svc
              .from('workout_sessions')
              .select('user_id, kcal_burned, started_at, status')
              .in('user_id', userIds)
              .gte('started_at', since),
          ),
        ])
      : [[], [], []];

    const dayFor = (userId: string, tz: string): DayNumbers => {
      const { start, end } = dayBounds(tz, localDate(tz, now));
      const inDay = (iso: string) => {
        const t = Date.parse(iso);
        return t >= start.getTime() && t < end.getTime();
      };
      const sum = (rows: Row[], k: string, at: string, f: (r: Row) => boolean = () => true) =>
        rows
          .filter((r) => r.user_id === userId && inDay(r[at]) && f(r))
          .reduce((a, r) => a + Number(r[k] ?? 0), 0);
      return {
        kcalIn: sum((meals ?? []) as Row[], 'kcal', 'eaten_at'),
        waterMl: sum((water ?? []) as Row[], 'ml', 'logged_at'),
        kcalBurned: sum(
          (sessions ?? []) as Row[],
          'kcal_burned',
          'started_at',
          (r) => r.status === 'done',
        ),
      };
    };

    // 2. Decide each reminder, then claim them all in notification_log at once (dedupe).
    const decided = due.map((r) => {
      const p = profileBy.get(r.user_id);
      const tz = p?.timezone ?? 'Asia/Kolkata';
      const fireAt = new Date(r.next_fire_at);
      const ymd = localDate(tz, fireAt);
      const slotKey = `${ymd}T${String(r.local_time).slice(0, 5)}`;
      const link = linkBy.get(r.user_id);
      const t = templates.find(
        (x) => x.user_id === r.user_id && x.iso_weekday === isoWeekday(ymd) && !x.is_rest_day,
      );
      let status = 'sent';
      if (!p || !link?.telegram_chat_id || p.notifyChannel === 'local') status = 'no_channel';
      else if (link.muted_until && Date.parse(link.muted_until) > now.getTime()) status = 'muted';
      else if (now.getTime() - fireAt.getTime() > STALE_MS) status = 'stale';
      else if (GYM_DAY_TYPES.has(r.type) && (!t || !p.gymTime)) status = 'rest_day';
      const text =
        status === 'sent'
          ? reminderText(r.type, {
              templateName: t?.name ?? null,
              breakfast:
                dayTimeline({
                  wake: p!.wakeTime,
                  sleep: p!.sleepTime,
                  gymTime: t ? p!.gymTime : null,
                  gymMinutes: p!.gymDurationMin,
                }).find((s) => s.slot === 'breakfast')?.time ?? null,
              day: dayFor(r.user_id, tz),
            })
          : '';
      return { r, tz, slotKey, status, text, chatId: link?.telegram_chat_id as number | undefined };
    });

    const claimed = ((await q(
      svc
        .from('notification_log')
        .upsert(
          decided.map((d) => ({
            user_id: d.r.user_id,
            type: d.r.type,
            slot_key: d.slotKey,
            channel: 'telegram',
            status: d.status,
          })),
          { onConflict: 'user_id,type,slot_key', ignoreDuplicates: true },
        )
        .select('id, user_id, type, slot_key'),
    )) ?? []) as Row[];
    const claimKey = (u: string, t: string, s: string) => `${u}|${t}|${s}`;
    const claimedIds = new Map(claimed.map((c) => [claimKey(c.user_id, c.type, c.slot_key), c.id]));

    // 3. One message per chat per run (≤ 1 msg/s per chat): join texts due together.
    const byChat = new Map<number, { texts: string[]; logIds: unknown[] }>();
    for (const d of decided) {
      const id = claimedIds.get(claimKey(d.r.user_id, d.r.type, d.slotKey));
      if (d.status !== 'sent' || id === undefined || !d.chatId) {
        result.skipped++;
        continue;
      }
      const e = byChat.get(d.chatId) ?? { texts: [], logIds: [] };
      e.texts.push(d.text);
      e.logIds.push(id);
      byChat.set(d.chatId, e);
    }
    const failed: unknown[] = [];
    for (const [chatId, e] of byChat) {
      used++;
      const ok = tg ? await tg.send(chatId, e.texts.join('\n\n')) : false;
      if (ok) result.sent += e.logIds.length;
      else failed.push(...e.logIds);
    }
    if (failed.length)
      await q(svc.from('notification_log').update({ status: 'failed' }).in('id', failed));

    // 4. Move every due reminder to its next local occurrence.
    await q(
      svc.from('reminders').upsert(
        decided.map((d) => ({
          id: d.r.id,
          user_id: d.r.user_id,
          type: d.r.type,
          local_time: d.r.local_time,
          enabled: d.r.enabled,
          next_fire_at: nextLocalOccurrence(
            d.tz,
            String(d.r.local_time).slice(0, 5),
            new Date(Math.max(now.getTime(), Date.parse(d.r.next_fire_at))),
          ).toISOString(),
        })),
      ),
    );
  }

  // 5. Weekly reports, as budget allows.
  const room = Math.min(MAX_REPORTS, Math.floor((BUDGET - used - 2) / COST_PER_REPORT));
  if (room > 0) result.reports = await weeklyReports(deps, env, svc, tg, now, room);
  return result;
}

async function weeklyReports(
  deps: Deps,
  env: Env,
  svc: SupabaseClient,
  tg: TelegramApi | null,
  now: Date,
  room: number,
): Promise<number> {
  const profiles = (check(
    await svc
      .from('profiles')
      .select('user_id, timezone, report_day, report_time, onboarded_at')
      .limit(1000),
  ) ?? []) as Row[];
  const candidates = profiles
    .filter((p) => p.onboarded_at)
    .map((p) => ({
      userId: p.user_id as string,
      week: dueReportWeek(
        p.timezone ?? 'Asia/Kolkata',
        p.report_day ?? 7,
        String(p.report_time ?? '21:00').slice(0, 5),
        now,
      ),
    }))
    .filter((x): x is { userId: string; week: string } => !!x.week);
  if (!candidates.length) return 0;
  const weeks = [...new Set(candidates.map((c) => c.week))];
  const existing = (check(
    await svc
      .from('weekly_reports')
      .select('user_id, week_start')
      .in('week_start', weeks)
      .in(
        'user_id',
        candidates.map((c) => c.userId),
      ),
  ) ?? []) as Row[];
  const have = new Set(existing.map((e) => `${e.user_id}|${e.week_start}`));
  const todo = candidates.filter((c) => !have.has(`${c.userId}|${c.week}`)).slice(0, room);
  if (!todo.length) return 0;
  const links = (check(
    await svc
      .from('channel_links')
      .select('user_id, telegram_chat_id')
      .in(
        'user_id',
        todo.map((t) => t.userId),
      ),
  ) ?? []) as Row[];
  let made = 0;
  for (const t of todo) {
    try {
      const rep = await generateReport(svc, deps, env, t.userId, t.week);
      made++;
      const chat = links.find((l) => l.user_id === t.userId)?.telegram_chat_id;
      if (tg && chat) await tg.send(chat, reportTeaser(rep.stats));
    } catch (e) {
      console.log(JSON.stringify({ cron: 'report_failed', user: t.userId, err: String(e) }));
    }
  }
  return made;
}

export function reportTeaser(s: Row): string {
  const parts = [
    `${s.training?.workouts_done ?? 0}${s.training?.workouts_planned ? `/${s.training.workouts_planned}` : ''} workouts`,
    s.nutrition?.avg_kcal != null && `avg ${fmt(s.nutrition.avg_kcal)} kcal`,
    s.sleep?.avg_hours != null && `sleep ${s.sleep.avg_hours} h`,
  ].filter(Boolean);
  return `Your weekly report is ready: ${parts.join(' · ')}. Open RepSutra › Progress › Reports.`;
}
