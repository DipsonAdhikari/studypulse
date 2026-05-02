create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  start_time time,
  end_time time,
  repeat_type text not null default 'daily',
  days_of_week text[] default '{}',
  category text not null default 'other',
  is_active boolean not null default true,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table public.routines
add column if not exists is_active boolean not null default true;

create table if not exists public.routine_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null references public.routines(id) on delete cascade,
  completion_date date not null,
  completed_at timestamp with time zone default now(),
  unique (user_id, routine_id, completion_date)
);

alter table public.routines enable row level security;
alter table public.routine_completions enable row level security;

drop policy if exists "Users can select their own routines" on public.routines;
create policy "Users can select their own routines"
on public.routines
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own routines" on public.routines;
create policy "Users can insert their own routines"
on public.routines
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own routines" on public.routines;
create policy "Users can update their own routines"
on public.routines
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own routines" on public.routines;
create policy "Users can delete their own routines"
on public.routines
for delete
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can select their own routine completions" on public.routine_completions;
create policy "Users can select their own routine completions"
on public.routine_completions
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own routine completions" on public.routine_completions;
create policy "Users can insert their own routine completions"
on public.routine_completions
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own routine completions" on public.routine_completions;
create policy "Users can update their own routine completions"
on public.routine_completions
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own routine completions" on public.routine_completions;
create policy "Users can delete their own routine completions"
on public.routine_completions
for delete
to authenticated
using (auth.uid() = user_id);
