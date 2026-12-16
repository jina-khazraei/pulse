-- Pulse: period tracking and step counts
-- Run this in the Supabase SQL editor after 0001_init.sql.

-- ---------------------------------------------------------------------------
-- New profile settings
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists steps_goal           int not null default 10000,
  add column if not exists cycle_length_default int not null default 28
    check (cycle_length_default between 15 and 60),
  add column if not exists period_length_default int not null default 5
    check (period_length_default between 1 and 14);

-- ---------------------------------------------------------------------------
-- Daily step totals, synced from the iPhone's motion data.
-- The phone keeps only 7 days of history, so the app saves each day here.
-- ---------------------------------------------------------------------------
create table if not exists public.step_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  steps       int  not null check (steps >= 0),
  updated_at  timestamptz not null default now(),
  unique (user_id, day)
);

-- ---------------------------------------------------------------------------
-- Cycle log: one row per day the user logged something
-- flow is null on days with symptoms or notes but no bleeding.
-- ---------------------------------------------------------------------------
create table if not exists public.cycle_days (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  flow        text check (flow in ('spotting', 'light', 'medium', 'heavy')),
  symptoms    text[] not null default '{}',
  moods       text[] not null default '{}',
  notes       text,
  updated_at  timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists cycle_days_user_day_idx on public.cycle_days (user_id, day);

drop trigger if exists cycle_days_updated_at on public.cycle_days;
create trigger cycle_days_updated_at
  before update on public.cycle_days
  for each row execute function public.set_updated_at();

drop trigger if exists step_logs_updated_at on public.step_logs;
create trigger step_logs_updated_at
  before update on public.step_logs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: private to each user
-- ---------------------------------------------------------------------------
alter table public.step_logs  enable row level security;
alter table public.cycle_days enable row level security;

drop policy if exists "own steps" on public.step_logs;
create policy "own steps" on public.step_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own cycle days" on public.cycle_days;
create policy "own cycle days" on public.cycle_days
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
