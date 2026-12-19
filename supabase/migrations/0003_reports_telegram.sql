-- Phase 4: weekly stats, Telegram mute.

alter table channel_links add column if not exists muted_until timestamptz;

/*
  All numbers for one week (Mon–Sun, user's local dates). Targets come from code (the
  formulas live in packages/shared) and are passed in so "days within 10%" etc. can be counted here.
*/
create or replace function public.weekly_stats(
  p_user uuid,
  p_week_start date,
  p_target_kcal numeric default null,
  p_target_protein numeric default null,
  p_target_water numeric default null
) returns jsonb
language sql stable security invoker set search_path = public as $$
with p as (select timezone as tz, sleep_target_hours from profiles where user_id = p_user),
wk as (select p_week_start as d0, p_week_start + 7 as d1, p_week_start - 7 as p0),
sess as (
  select s.*, (s.started_at at time zone p.tz)::date as d from workout_sessions s, p
  where s.user_id = p_user and s.status = 'done'
),
sets as (
  select l.*, (l.logged_at at time zone p.tz)::date as d, e.primary_muscles[1] as muscle
  from set_logs l join exercises e on e.id = l.exercise_id, p
  where l.user_id = p_user
),
vol as (
  select muscle,
         sum(case when d >= (select d0 from wk) and d < (select d1 from wk) then weight_kg * reps else 0 end) as cur,
         sum(case when d >= (select p0 from wk) and d < (select d0 from wk) then weight_kg * reps else 0 end) as prev
  from sets group by muscle
),
prs as (
  select l.exercise_id, max(l.weight_kg) as weight_kg
  from sets l
  where l.d >= p_week_start and l.d < (p_week_start + 7) and l.reps > 0 and l.weight_kg > 0
  group by l.exercise_id
  having max(l.weight_kg) > coalesce((select max(o.weight_kg) from sets o where o.exercise_id = l.exercise_id and o.d < p_week_start and o.reps > 0), 0)
     and exists (select 1 from sets o where o.exercise_id = l.exercise_id and o.d < p_week_start)
),
weeks as (
  select distinct date_trunc('week', d)::date as w from sess
),
streak as (
  select count(*)::int as n from (
    select w, row_number() over (order by w desc) as rn from weeks where w <= p_week_start
  ) x where w = p_week_start - ((rn - 1) * 7)::int
),
days as (
  select dt::date as d from wk, generate_series(wk.d0, wk.d1 - 1, interval '1 day') dt
),
food as (
  select (m.eaten_at at time zone p.tz)::date as d, sum(m.kcal) as kcal, sum(m.protein_g) as protein
  from meal_logs m, p where m.user_id = p_user group by 1
),
water as (
  select (w.logged_at at time zone p.tz)::date as d, sum(w.ml) as ml
  from water_logs w, p where w.user_id = p_user group by 1
),
slp as (
  select sl.*, extract(epoch from (sl.sleep_end - sl.sleep_start)) / 3600 as hours,
         extract(hour from sl.sleep_start at time zone p.tz) * 60 + extract(minute from sl.sleep_start at time zone p.tz) as bed_min,
         extract(hour from sl.sleep_end at time zone p.tz) * 60 + extract(minute from sl.sleep_end at time zone p.tz) as wake_min
  from sleep_logs sl, p, wk
  where sl.user_id = p_user and sl.sleep_end is not null and sl.local_date >= wk.d0 and sl.local_date < wk.d1
),
wt as (
  select
    avg(weight_kg) filter (where (measured_at at time zone p.tz)::date >= wk.d1 - 7 and (measured_at at time zone p.tz)::date < wk.d1) as cur,
    avg(weight_kg) filter (where (measured_at at time zone p.tz)::date >= wk.d1 - 14 and (measured_at at time zone p.tz)::date < wk.d1 - 7) as prev
  from body_metrics, p, wk where user_id = p_user
),
planned as (
  select count(*)::int as n from workout_templates t join gyms g on g.id = t.gym_id
  where t.user_id = p_user and g.is_active and not t.is_rest_day
)
select jsonb_build_object(
  'week_start', p_week_start,
  'training', jsonb_build_object(
    'workouts_done', (select count(*) from sess, wk where d >= wk.d0 and d < wk.d1),
    'workouts_planned', (select n from planned),
    'volume_by_muscle', coalesce((select jsonb_object_agg(muscle, round(cur)) from vol where cur > 0), '{}'::jsonb),
    'volume_by_muscle_prev', coalesce((select jsonb_object_agg(muscle, round(prev)) from vol where prev > 0), '{}'::jsonb),
    'prs', coalesce((select jsonb_agg(jsonb_build_object('exercise_id', exercise_id, 'weight_kg', weight_kg)) from prs), '[]'::jsonb),
    'kcal_burned_total', coalesce((select round(sum(kcal_burned)) from sess, wk where d >= wk.d0 and d < wk.d1), 0),
    'streak_weeks', coalesce((select n from streak), 0)
  ),
  'nutrition', jsonb_build_object(
    'avg_kcal', (select round(avg(kcal)) from food, wk where d >= wk.d0 and d < wk.d1),
    'target_kcal', p_target_kcal,
    'days_within_10pct', (select count(*) from food, wk where d >= wk.d0 and d < wk.d1 and p_target_kcal is not null and abs(kcal - p_target_kcal) <= p_target_kcal * 0.1),
    'avg_protein_g', (select round(avg(protein)) from food, wk where d >= wk.d0 and d < wk.d1),
    'target_protein_g', p_target_protein,
    'days_logged', (select count(*) from food, wk where d >= wk.d0 and d < wk.d1)
  ),
  'water', jsonb_build_object(
    'avg_ml', (select round(coalesce(sum(w.ml), 0) / 7.0) from days left join water w using (d)),
    'target_ml', p_target_water,
    'days_hit', (select count(*) from water, wk where d >= wk.d0 and d < wk.d1 and p_target_water is not null and ml >= p_target_water)
  ),
  'sleep', jsonb_build_object(
    'avg_hours', (select round(avg(hours)::numeric, 1) from slp),
    'target_hours', (select sleep_target_hours from p),
    -- Circular mean of clock times so 23:30 and 00:30 average to 00:00.
    'avg_bedtime', (select to_char(make_time(0, 0, 0) + make_interval(mins => (round(((degrees(atan2(avg(sin(radians(bed_min / 4.0))), avg(cos(radians(bed_min / 4.0))))) + 360)::numeric % 360) * 4)::int % 1440)), 'HH24:MI') from slp having count(*) > 0),
    'avg_wake', (select to_char(make_time(0, 0, 0) + make_interval(mins => (round(((degrees(atan2(avg(sin(radians(wake_min / 4.0))), avg(cos(radians(wake_min / 4.0))))) + 360)::numeric % 360) * 4)::int % 1440)), 'HH24:MI') from slp having count(*) > 0),
    'wake_sd_min', (select round(stddev_pop(wake_min)) from slp),
    'nights_under_7h', (select count(*) from slp where hours < 7),
    'nights_logged', (select count(*) from slp)
  ),
  'body', jsonb_build_object(
    'weight_avg_7d', (select round(cur, 1) from wt),
    'weight_avg_prev_7d', (select round(prev, 1) from wt),
    'delta_kg', (select round(cur - prev, 1) from wt)
  )
);
$$;

-- Signed-in users (RLS limits them to their own rows) and the service role only.
revoke execute on function public.weekly_stats(uuid, date, numeric, numeric, numeric) from public;
do $$
declare r text;
begin
  foreach r in array array['authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('grant execute on function public.weekly_stats(uuid, date, numeric, numeric, numeric) to %I', r);
    end if;
  end loop;
end $$;

-- Cron looks up due reminders and linked chats by these.
create index if not exists reminders_user_idx on reminders (user_id);
