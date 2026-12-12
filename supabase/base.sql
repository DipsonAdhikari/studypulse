-- Base tables the app still uses from the original StudyPulse project: to-dos and focus sessions.
-- Run after profiles.sql and planner.sql, before habits.sql. Safe to run more than once.

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  subject_id uuid,
  subject text,
  title text not null,
  description text,
  priority text default 'medium',
  status text default 'pending',
  due_date date,
  estimated_pomodoros integer default 1,
  completed_pomodoros integer default 0,
  created_at timestamptz default now(),
  completed_at timestamptz
);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  task_id uuid,
  subject_id uuid,
  duration_minutes integer not null,
  session_type text default 'focus',
  started_at timestamptz,
  ended_at timestamptz,
  completed boolean default false
);

alter table public.tasks enable row level security;
alter table public.focus_sessions enable row level security;

drop policy if exists "Users manage their own tasks" on public.tasks;
create policy "Users manage their own tasks" on public.tasks
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own focus sessions" on public.focus_sessions;
create policy "Users manage their own focus sessions" on public.focus_sessions
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
