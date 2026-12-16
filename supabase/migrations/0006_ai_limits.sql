-- Pulse: daily limits on AI estimates
-- Run this in the Supabase SQL editor after 0005_workouts.sql, and BEFORE
-- deploying the updated analyze-meal and workout-video functions.
--
-- Every photo, description, label, recipe and workout-video read costs API
-- credits. These limits keep the bill predictable once other people use Pulse:
--   per_user_per_day  how many AI requests one account can make in a day
--   total_per_day     how many AI requests all accounts together can make
-- Days are counted in UTC. To change the limits, edit the single row of
-- ai_limits in the Table Editor (or: update public.ai_limits set ...).

-- ---------------------------------------------------------------------------
-- The limits (one row). No policies, so the app can't read or change it.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_limits (
  id                boolean primary key default true check (id),
  per_user_per_day  integer not null default 20  check (per_user_per_day >= 0),
  total_per_day     integer not null default 300 check (total_per_day >= 0)
);
insert into public.ai_limits (id) values (true) on conflict (id) do nothing;
alter table public.ai_limits enable row level security;

-- ---------------------------------------------------------------------------
-- How many AI requests each account has made each day.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_usage (
  user_id  uuid    not null references auth.users (id) on delete cascade,
  day      date    not null,
  used     integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);
create index if not exists ai_usage_day_idx on public.ai_usage (day);
alter table public.ai_usage enable row level security;

-- People can see their own count; only use_ai_credit() below can change it.
drop policy if exists "ai_usage: read own" on public.ai_usage;
create policy "ai_usage: read own" on public.ai_usage
  for select using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Called by the server functions before each AI request, as the signed-in
-- user. Counts the request and says whether it may go ahead.
-- Returns { allowed, reason, used, limit }.
-- ---------------------------------------------------------------------------
create or replace function public.use_ai_credit()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_day    date := (now() at time zone 'utc')::date;
  v_limits public.ai_limits%rowtype;
  v_used   integer;
  v_total  integer;
begin
  if v_uid is null then
    return jsonb_build_object('allowed', false, 'reason', 'signed_out');
  end if;

  select * into v_limits from public.ai_limits where id;
  if not found then
    return jsonb_build_object('allowed', false, 'reason', 'unavailable');
  end if;

  -- One request at a time per day, so two phones can't both take the last one
  perform pg_advisory_xact_lock(hashtext('pulse.ai_usage.' || v_day::text));

  select used into v_used from public.ai_usage where user_id = v_uid and day = v_day;
  v_used := coalesce(v_used, 0);
  if v_used >= v_limits.per_user_per_day then
    return jsonb_build_object('allowed', false, 'reason', 'user_limit',
                              'used', v_used, 'limit', v_limits.per_user_per_day);
  end if;

  select coalesce(sum(used), 0) into v_total from public.ai_usage where day = v_day;
  if v_total >= v_limits.total_per_day then
    return jsonb_build_object('allowed', false, 'reason', 'total_limit',
                              'used', v_used, 'limit', v_limits.per_user_per_day);
  end if;

  insert into public.ai_usage (user_id, day, used) values (v_uid, v_day, 1)
  on conflict (user_id, day) do update set used = public.ai_usage.used + 1;

  return jsonb_build_object('allowed', true, 'used', v_used + 1,
                            'limit', v_limits.per_user_per_day);
end;
$$;

revoke all on function public.use_ai_credit() from public, anon;
grant execute on function public.use_ai_credit() to authenticated;
