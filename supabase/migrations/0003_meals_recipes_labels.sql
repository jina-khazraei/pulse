-- Pulse: saved meals, recipes and foods read from nutrition labels
-- Run this in the Supabase SQL editor after 0002_cycle_and_steps.sql.

-- ---------------------------------------------------------------------------
-- Recipes are saved foods with their ingredient list and number of servings.
-- Foods can now also come from a nutrition label photo.
-- ---------------------------------------------------------------------------
alter table public.foods
  add column if not exists ingredients jsonb,
  add column if not exists servings    numeric check (servings > 0);

alter table public.foods drop constraint if exists foods_source_check;
alter table public.foods add constraint foods_source_check
  check (source in ('custom', 'openfoodfacts', 'ai', 'recipe', 'label'));

alter table public.diary_entries drop constraint if exists diary_entries_source_check;
alter table public.diary_entries add constraint diary_entries_source_check
  check (source in ('manual', 'custom', 'openfoodfacts', 'ai_photo', 'ai_text', 'quick_add', 'recent',
                    'recipe', 'label', 'saved_meal'));

-- ---------------------------------------------------------------------------
-- Saved meals: a group of foods logged together in one tap
-- items: [{ food_name, brand, grams, kcal, protein_g, carbs_g, fat_g }]
-- ---------------------------------------------------------------------------
create table if not exists public.saved_meals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  items       jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists saved_meals_user_idx on public.saved_meals (user_id, created_at desc);

alter table public.saved_meals enable row level security;

drop policy if exists "own saved meals" on public.saved_meals;
create policy "own saved meals" on public.saved_meals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
