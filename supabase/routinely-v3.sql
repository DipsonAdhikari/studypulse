-- Routinely v3: hydration log, start/stop jogs with step counts.

-- Jogs: started/ended timestamps and steps from the phone's step counter.
alter table public.run_logs add column if not exists started_at timestamptz;
alter table public.run_logs add column if not exists ended_at timestamptz;
alter table public.run_logs add column if not exists steps integer check (steps is null or steps >= 0);
alter table public.run_logs alter column distance_km set default 0;

-- Hydration --------------------------------------------------------------
create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  logged_at timestamptz not null default now(),
  ml integer not null check (ml > 0 and ml <= 5000),
  container text not null default 'glass' check (container in ('glass', 'bottle')),
  created_at timestamptz not null default now()
);

create index if not exists water_logs_user_date_idx on public.water_logs (user_id, log_date);
alter table public.water_logs enable row level security;

drop policy if exists "Users manage their own water logs" on public.water_logs;
create policy "Users manage their own water logs" on public.water_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
