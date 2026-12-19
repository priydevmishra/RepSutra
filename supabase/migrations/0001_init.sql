-- RepSutra initial schema. All timestamps are timestamptz (UTC).
create extension if not exists pgcrypto;

-- ───────────────────────────── Tables ─────────────────────────────

create table profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  sex text check (sex in ('male','female','unspecified')) default 'unspecified',
  birth_year int check (birth_year between 1930 and 2020),
  height_cm numeric(5,1),
  activity_level text check (activity_level in ('sedentary','light','moderate','very')) default 'moderate',
  goal text check (goal in ('cut','maintain','bulk')) default 'maintain',
  diet_type text check (diet_type in ('veg','egg','nonveg')) default 'veg',
  timezone text not null default 'Asia/Kolkata',
  wake_time time not null default '06:30',
  sleep_time time not null default '23:00',
  gym_time time,
  gym_duration_min int not null default 60,
  sleep_target_hours numeric(3,1) not null default 8,
  kcal_override int,
  report_day smallint not null default 7,       -- ISO weekday, 7 = Sunday
  report_time time not null default '21:00',
  notify_channel text not null default 'local' check (notify_channel in ('local','telegram','both')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at timestamptz not null default now(),
  weight_kg numeric(5,2) not null check (weight_kg between 25 and 300),
  body_fat_pct numeric(4,1)
);
create index on body_metrics (user_id, measured_at desc);

create table equipment (
  id text primary key,
  name text not null,
  category text not null check (category in ('machine','free_weight','bodyweight','cardio')),
  primary_muscles text[] not null default '{}',
  model_url text,
  thumbnail_url text,
  sort int not null default 0
);

create table exercises (
  id text primary key default gen_random_uuid()::text,
  user_id uuid references auth.users(id) on delete cascade,   -- null = global catalog
  name text not null,
  kind text not null check (kind in ('compound','isolation','cardio','core')),
  primary_muscles text[] not null,
  secondary_muscles text[] not null default '{}',
  met numeric(4,1) not null default 3.5,
  media_frames text[] not null default '{}',
  instructions text[] not null default '{}',
  priority int not null default 50
);
create index on exercises (user_id);

create table exercise_equipment (
  exercise_id text references exercises(id) on delete cascade,
  equipment_id text references equipment(id) on delete cascade,
  primary key (exercise_id, equipment_id)            -- ALL listed items are required
);

create table gyms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index one_active_gym on gyms (user_id) where is_active;

create table gym_equipment (
  gym_id uuid references gyms(id) on delete cascade,
  equipment_id text references equipment(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (gym_id, equipment_id)
);

create table workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gym_id uuid not null references gyms(id) on delete cascade,
  iso_weekday smallint not null check (iso_weekday between 1 and 7),
  name text not null default '',
  muscle_groups text[] not null default '{}',
  is_rest_day boolean not null default false,
  unique (gym_id, iso_weekday)
);

create table template_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid not null references workout_templates(id) on delete cascade,
  exercise_id text not null references exercises(id),
  position int not null,
  sets int not null default 3 check (sets between 1 and 10),
  reps_min int not null default 8,
  reps_max int not null default 12,
  rest_sec int not null default 90,
  target_weight_kg numeric(5,2),
  is_timed boolean not null default false,          -- reps field holds seconds/minutes
  swapped_from text                                 -- set when auto-swapped on import
);
create index on template_exercises (template_id, position);

create table workout_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  gym_id uuid references gyms(id) on delete set null,
  template_id uuid references workout_templates(id) on delete set null,
  started_at timestamptz not null,
  ended_at timestamptz,
  active_minutes numeric(5,1),
  kcal_burned numeric(6,1),
  status text not null default 'active' check (status in ('active','done','abandoned')),
  updated_at timestamptz not null default now()
);
create index on workout_sessions (user_id, started_at desc);

create table set_logs (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references workout_sessions(id) on delete cascade,
  exercise_id text not null references exercises(id),
  set_no int not null,
  reps int not null check (reps between 0 and 100),
  weight_kg numeric(6,2) not null default 0,
  logged_at timestamptz not null
);
create index on set_logs (session_id);
create index on set_logs (user_id, exercise_id, logged_at desc);

create table meal_logs (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  eaten_at timestamptz not null,
  meal_slot text not null,
  description text not null default '',
  items jsonb not null default '[]',
  kcal numeric(6,1) not null,
  protein_g numeric(5,1) not null default 0,
  carbs_g numeric(5,1) not null default 0,
  fat_g numeric(5,1) not null default 0,
  source text not null check (source in ('manual','ai_parsed','ai_plan','favourite'))
);
create index on meal_logs (user_id, eaten_at desc);

create table food_favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  quantity numeric, unit text,
  kcal numeric(6,1) not null, protein_g numeric(5,1), carbs_g numeric(5,1), fat_g numeric(5,1),
  use_count int not null default 0
);

create table water_logs (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at timestamptz not null,
  ml int not null check (ml between 1 and 3000)
);
create index on water_logs (user_id, logged_at desc);

create table sleep_logs (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  sleep_start timestamptz not null,
  sleep_end timestamptz,
  local_date date,
  source text not null check (source in ('button','notification','telegram','prompt','health_connect')),
  quality smallint check (quality between 1 and 5)
);
create unique index on sleep_logs (user_id, local_date) where local_date is not null;

create table reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('morning_brief','evening_summary','weekly_report','water','workout','pre_meal','post_meal','bedtime')),
  local_time time not null,
  enabled boolean not null default true,
  next_fire_at timestamptz not null
);
create index on reminders (enabled, next_fire_at);

create table notification_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  slot_key text not null,
  channel text not null,
  status text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, type, slot_key)
);

create table channel_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telegram_chat_id bigint unique,
  link_code text unique,
  link_code_expires_at timestamptz
);

create table ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  input_hash text not null,
  response jsonb not null,
  tokens int,
  created_at timestamptz not null default now(),
  unique (user_id, kind, input_hash)
);

create table weekly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  stats jsonb not null,
  ai_summary jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table shared_splits (
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  owner_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

-- ─────────────────────── Triggers and functions ───────────────────────

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on profiles for each row execute function touch_updated_at();
create trigger sessions_touch before update on workout_sessions for each row execute function touch_updated_at();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Exercises (global or own) whose required equipment is all present in the gym.
create function public.available_exercises(p_gym uuid) returns setof exercises
language sql stable security invoker set search_path = public as $$
  select e.* from exercises e
  where (e.user_id is null or e.user_id = auth.uid())
    and not exists (
      select 1 from exercise_equipment ee
      where ee.exercise_id = e.id
        and not exists (
          select 1 from gym_equipment ge where ge.gym_id = p_gym and ge.equipment_id = ee.equipment_id
        )
    );
$$;

-- Per user, per local date totals. security_invoker so RLS of the base tables applies.
create view daily_totals with (security_invoker = true) as
with ev as (
  select m.user_id, (m.eaten_at at time zone p.timezone)::date as local_date,
         m.kcal as kcal_in, m.protein_g, 0::numeric as water_ml, 0::numeric as kcal_burned, 0 as sessions_done
    from meal_logs m join profiles p using (user_id)
  union all
  select w.user_id, (w.logged_at at time zone p.timezone)::date, 0, 0, w.ml, 0, 0
    from water_logs w join profiles p using (user_id)
  union all
  select s.user_id, (s.started_at at time zone p.timezone)::date, 0, 0, 0, coalesce(s.kcal_burned, 0), 1
    from workout_sessions s join profiles p using (user_id)
   where s.status = 'done'
)
select user_id, local_date,
       sum(kcal_in) as kcal_in, sum(protein_g) as protein_g, sum(water_ml) as water_ml,
       sum(kcal_burned) as kcal_burned, sum(sessions_done)::int as sessions_done
  from ev group by user_id, local_date;

-- weekly_stats(p_user, p_week_start) is added with the weekly report in phase 4.

-- ───────────────────────── Row-level security ─────────────────────────

alter table profiles enable row level security;
alter table body_metrics enable row level security;
alter table equipment enable row level security;
alter table exercises enable row level security;
alter table exercise_equipment enable row level security;
alter table gyms enable row level security;
alter table gym_equipment enable row level security;
alter table workout_templates enable row level security;
alter table template_exercises enable row level security;
alter table workout_sessions enable row level security;
alter table set_logs enable row level security;
alter table meal_logs enable row level security;
alter table food_favourites enable row level security;
alter table water_logs enable row level security;
alter table sleep_logs enable row level security;
alter table reminders enable row level security;
alter table notification_log enable row level security;
alter table channel_links enable row level security;
alter table ai_suggestions enable row level security;
alter table weekly_reports enable row level security;
alter table shared_splits enable row level security;

-- Plain user-owned tables.
do $$
declare t text;
begin
  foreach t in array array['profiles','body_metrics','gyms','workout_sessions','set_logs','meal_logs',
                           'food_favourites','water_logs','sleep_logs','weekly_reports']
  loop
    execute format(
      'create policy own_rows on %I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Child tables also require the parent to belong to the caller.
create policy own_rows on gym_equipment for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from gyms g where g.id = gym_id and g.user_id = (select auth.uid())));

create policy own_rows on workout_templates for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from gyms g where g.id = gym_id and g.user_id = (select auth.uid())));

create policy own_rows on template_exercises for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from workout_templates t where t.id = template_id and t.user_id = (select auth.uid()))
              and exists (select 1 from exercises e where e.id = exercise_id and (e.user_id is null or e.user_id = (select auth.uid()))));

-- Catalog.
create policy read_all on equipment for select to authenticated using (true);

create policy read_visible on exercises for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy insert_own on exercises for insert to authenticated with check (user_id = (select auth.uid()));
create policy update_own on exercises for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy delete_own on exercises for delete to authenticated using (user_id = (select auth.uid()));

create policy read_all on exercise_equipment for select to authenticated using (true);
create policy insert_own on exercise_equipment for insert to authenticated
  with check (exists (select 1 from exercises e where e.id = exercise_id and e.user_id = (select auth.uid())));
create policy delete_own on exercise_equipment for delete to authenticated
  using (exists (select 1 from exercises e where e.id = exercise_id and e.user_id = (select auth.uid())));

-- Splits: insert own; reading by code goes through the API (service role).
create policy insert_own on shared_splits for insert to authenticated with check (owner_id = (select auth.uid()));

-- channel_links, reminders, notification_log, ai_suggestions: no client policies (service role only).
