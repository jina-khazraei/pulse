-- Pulse: Workouts (exercise videos saved from TikTok, Instagram and YouTube)
-- Run this in the Supabase SQL editor after 0004_profile_photos.sql.

-- ---------------------------------------------------------------------------
-- Saved videos. Only the link, the caption and a copy of the cover are kept;
-- the video itself opens in TikTok, Instagram or YouTube.
-- ---------------------------------------------------------------------------
create table if not exists public.workout_videos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform     text not null check (platform in ('tiktok', 'youtube', 'instagram', 'other')),
  url          text not null,
  external_id  text,            -- the platform's video id, used to spot duplicates
  title        text not null,
  author       text,
  caption      text,
  category     text not null check (category in
               ('posture', 'legs_glutes', 'arms', 'waist_core', 'cardio', 'full_body', 'stretching', 'gym')),
  -- [{ id, name, sets, kind: 'reps'|'time', reps, seconds, per_side, met, sec_per_rep, counted_by_steps, guessed }]
  moves        jsonb not null default '[]'::jsonb,
  cover_path   text,            -- file in the private "workout-covers" bucket
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, platform, external_id)
);
create index if not exists workout_videos_user_idx on public.workout_videos (user_id, category, created_at desc);

drop trigger if exists workout_videos_updated_at on public.workout_videos;
create trigger workout_videos_updated_at
  before update on public.workout_videos
  for each row execute function public.set_updated_at();

alter table public.workout_videos enable row level security;

drop policy if exists "own workout videos" on public.workout_videos;
create policy "own workout videos" on public.workout_videos
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Ticking a move adds an exercise log for that day, so it shows in the diary
-- and counts toward the day's calories. Unticking removes it. A new day starts
-- with nothing ticked. Deleting a video keeps the calories already logged.
-- ---------------------------------------------------------------------------
alter table public.exercise_logs
  add column if not exists workout_video_id uuid references public.workout_videos (id) on delete set null,
  add column if not exists workout_move_id  text,
  add column if not exists counted_by_steps boolean not null default false;

-- One log per move per day (normal exercise logs have no move id, so they never clash)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'exercise_logs_workout_move_once') then
    alter table public.exercise_logs
      add constraint exercise_logs_workout_move_once
      unique (user_id, entry_date, workout_video_id, workout_move_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Covers: private bucket, each user only reaches their own folder
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('workout-covers', 'workout-covers', false)
on conflict (id) do nothing;

drop policy if exists "workout cover read own" on storage.objects;
create policy "workout cover read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'workout-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "workout cover insert own" on storage.objects;
create policy "workout cover insert own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'workout-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "workout cover update own" on storage.objects;
create policy "workout cover update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'workout-covers' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'workout-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "workout cover delete own" on storage.objects;
create policy "workout cover delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'workout-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
