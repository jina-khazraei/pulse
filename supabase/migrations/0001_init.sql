-- Pulse database schema
-- Run this once in the Supabase SQL editor (or with `supabase db push`).

-- ---------------------------------------------------------------------------
-- Profiles: body stats and daily goals (one row per user)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  display_name     text,
  sex              text not null check (sex in ('female', 'male')),
  birth_year       int  not null check (birth_year between 1900 and 2100),
  height_cm        numeric(5,1) not null check (height_cm > 0),
  start_weight_kg  numeric(5,1) not null check (start_weight_kg > 0),
  goal_weight_kg   numeric(5,1) check (goal_weight_kg > 0),
  activity_level   text not null default 'light'
                   check (activity_level in ('sedentary', 'light', 'moderate', 'very')),
  weekly_goal_kg   numeric(3,2) not null default 0,   -- negative = lose, positive = gain
  calorie_goal     int  not null check (calorie_goal > 0),
  protein_goal_g   int  not null,
  carbs_goal_g     int  not null,
  fat_goal_g       int  not null,
  water_goal_ml    int  not null default 2000,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Foods the user created or saved (custom foods, scanned products)
-- Nutrition is stored per 100 g so any portion can be calculated.
-- ---------------------------------------------------------------------------
create table if not exists public.foods (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name              text not null,
  brand             text,
  barcode           text,
  kcal_per_100g     numeric not null check (kcal_per_100g >= 0),
  protein_per_100g  numeric not null default 0,
  carbs_per_100g    numeric not null default 0,
  fat_per_100g      numeric not null default 0,
  serving_g         numeric,
  serving_label     text,
  source            text not null default 'custom'
                    check (source in ('custom', 'openfoodfacts', 'ai')),
  created_at        timestamptz not null default now()
);
create index if not exists foods_user_idx on public.foods (user_id, created_at desc);
create index if not exists foods_barcode_idx on public.foods (user_id, barcode);

-- ---------------------------------------------------------------------------
-- Diary: every food logged, per day and meal
-- Totals are stored (not just a link to foods) so history never changes
-- if a custom food is later edited or deleted.
-- ---------------------------------------------------------------------------
create table if not exists public.diary_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date  date not null,
  meal        text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snacks')),
  food_name   text not null,
  brand       text,
  grams       numeric,
  kcal        numeric not null check (kcal >= 0),
  protein_g   numeric not null default 0,
  carbs_g     numeric not null default 0,
  fat_g       numeric not null default 0,
  food_id     uuid references public.foods (id) on delete set null,
  source      text not null default 'manual'
              check (source in ('manual', 'custom', 'openfoodfacts', 'ai_photo', 'ai_text', 'quick_add', 'recent')),
  created_at  timestamptz not null default now()
);
create index if not exists diary_user_date_idx on public.diary_entries (user_id, entry_date);
create index if not exists diary_user_recent_idx on public.diary_entries (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Water, weight and exercise logs
-- ---------------------------------------------------------------------------
create table if not exists public.water_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date  date not null,
  ml          int  not null check (ml > 0),
  created_at  timestamptz not null default now()
);
create index if not exists water_user_date_idx on public.water_logs (user_id, entry_date);

create table if not exists public.weight_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date  date not null,
  weight_kg   numeric(5,1) not null check (weight_kg > 0),
  created_at  timestamptz not null default now(),
  unique (user_id, entry_date)
);

create table if not exists public.exercise_logs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date   date not null,
  name         text not null,
  minutes      int  not null check (minutes > 0),
  kcal_burned  int  not null check (kcal_burned >= 0),
  created_at   timestamptz not null default now()
);
create index if not exists exercise_user_date_idx on public.exercise_logs (user_id, entry_date);

-- ---------------------------------------------------------------------------
-- Keep profiles.updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: each user can only see and change their own rows
-- ---------------------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.foods         enable row level security;
alter table public.diary_entries enable row level security;
alter table public.water_logs    enable row level security;
alter table public.weight_logs   enable row level security;
alter table public.exercise_logs enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "own foods" on public.foods;
create policy "own foods" on public.foods
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own diary" on public.diary_entries;
create policy "own diary" on public.diary_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own water" on public.water_logs;
create policy "own water" on public.water_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own weight" on public.weight_logs;
create policy "own weight" on public.weight_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own exercise" on public.exercise_logs;
create policy "own exercise" on public.exercise_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
