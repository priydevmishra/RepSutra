-- Phase 5: daily steps from Health Connect (one row per local day).

create table if not exists daily_steps (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  steps int not null check (steps between 0 and 200000),
  source text not null default 'health_connect' check (source in ('health_connect', 'manual')),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date)
);

alter table daily_steps enable row level security;
drop policy if exists own_rows on daily_steps;
create policy own_rows on daily_steps for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
