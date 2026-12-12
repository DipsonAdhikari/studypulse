-- Habit tracker + schedule builder (additive migration).
-- Safe to run more than once.

-- Routines: icon, interval repeats ("every N days"), reminders, ordering.
alter table public.routines add column if not exists icon text;
alter table public.routines add column if not exists interval_days integer;
alter table public.routines add column if not exists anchor_date date;
alter table public.routines add column if not exists reminder boolean not null default true;
alter table public.routines add column if not exists sort_order integer not null default 0;
alter table public.routines add column if not exists updated_at timestamptz not null default now();

-- Check-ins: done on time / done late / skipped, plus an optional note.
alter table public.routine_completions add column if not exists status text not null default 'done';
alter table public.routine_completions add column if not exists note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'routine_completions_status_check'
  ) then
    alter table public.routine_completions
      add constraint routine_completions_status_check check (status in ('done', 'late', 'skipped'));
  end if;
end $$;

create index if not exists routine_completions_user_date_idx
  on public.routine_completions (user_id, completion_date);

-- The planner stores weekdays as 'Mon'..'Sun'.
alter table public.timetable_entries
  alter column day_of_week type text using day_of_week::text;

-- Screen time per app per day (synced from Android usage stats or entered manually).
create table if not exists public.screen_time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null,
  app_key text not null,
  app_label text not null,
  minutes integer not null default 0 check (minutes >= 0),
  source text not null default 'manual',
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date, app_key)
);

alter table public.screen_time_entries enable row level security;

drop policy if exists "Users can view their own screen time" on public.screen_time_entries;
create policy "Users can view their own screen time" on public.screen_time_entries
  for select using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own screen time" on public.screen_time_entries;
create policy "Users can insert their own screen time" on public.screen_time_entries
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own screen time" on public.screen_time_entries;
create policy "Users can update their own screen time" on public.screen_time_entries
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own screen time" on public.screen_time_entries;
create policy "Users can delete their own screen time" on public.screen_time_entries
  for delete using ((select auth.uid()) = user_id);
