-- Phase 2: daily totals also carry carbs and fat.
drop view if exists daily_totals;
create view daily_totals with (security_invoker = true) as
with ev as (
  select m.user_id, (m.eaten_at at time zone p.timezone)::date as local_date,
         m.kcal as kcal_in, m.protein_g, m.carbs_g, m.fat_g,
         0::numeric as water_ml, 0::numeric as kcal_burned, 0 as sessions_done
    from meal_logs m join profiles p using (user_id)
  union all
  select w.user_id, (w.logged_at at time zone p.timezone)::date, 0, 0, 0, 0, w.ml, 0, 0
    from water_logs w join profiles p using (user_id)
  union all
  select s.user_id, (s.started_at at time zone p.timezone)::date, 0, 0, 0, 0, 0, coalesce(s.kcal_burned, 0), 1
    from workout_sessions s join profiles p using (user_id)
   where s.status = 'done'
)
select user_id, local_date,
       sum(kcal_in) as kcal_in, sum(protein_g) as protein_g, sum(carbs_g) as carbs_g, sum(fat_g) as fat_g,
       sum(water_ml) as water_ml, sum(kcal_burned) as kcal_burned, sum(sessions_done)::int as sessions_done
  from ev group by user_id, local_date;

create index if not exists sleep_logs_user_start on sleep_logs (user_id, sleep_start desc);
create index if not exists food_favourites_user on food_favourites (user_id, use_count desc);
