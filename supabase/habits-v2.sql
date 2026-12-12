-- Routinely v2: build/quit habits, run & sleep logs, focus sessions linked to habits.
-- Additive and safe to run more than once.

-- Habits ------------------------------------------------------------------
alter table public.routines add column if not exists kind text not null default 'build';
alter table public.routines add column if not exists color text;
alter table public.routines add column if not exists log_kind text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'routines_kind_check') then
    alter table public.routines add constraint routines_kind_check check (kind in ('build', 'quit'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'routines_log_kind_check') then
    alter table public.routines add constraint routines_log_kind_check check (log_kind is null or log_kind in ('run'));
  end if;
end $$;

-- Check-ins: quit habits record 'done' (stayed clean) or 'slipped'.
alter table public.routine_completions drop constraint if exists routine_completions_status_check;
alter table public.routine_completions
  add constraint routine_completions_status_check check (status in ('done', 'late', 'skipped', 'slipped'));

-- Focus sessions can belong to a habit.
alter table public.focus_sessions add column if not exists routine_id uuid references public.routines (id) on delete set null;

-- Run log -----------------------------------------------------------------
create table if not exists public.run_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  routine_id uuid references public.routines (id) on delete set null,
  log_date date not null,
  distance_km numeric(6, 2) not null check (distance_km >= 0),
  duration_min numeric(6, 1) not null check (duration_min > 0),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists run_logs_user_date_idx on public.run_logs (user_id, log_date);
alter table public.run_logs enable row level security;

drop policy if exists "Users manage their own runs" on public.run_logs;
create policy "Users manage their own runs" on public.run_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Sleep log ---------------------------------------------------------------
create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  bed_at timestamptz not null,
  wake_at timestamptz not null,
  quality smallint check (quality between 1 and 5),
  created_at timestamptz not null default now(),
  unique (user_id, log_date),
  check (wake_at > bed_at)
);

alter table public.sleep_logs enable row level security;

drop policy if exists "Users manage their own sleep" on public.sleep_logs;
create policy "Users manage their own sleep" on public.sleep_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
