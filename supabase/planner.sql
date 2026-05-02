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

create table if not exists public.schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  scheduled_date date not null,
  start_time time,
  end_time time,
  category text not null default 'other',
  linked_subject_id uuid references public.subjects(id) on delete set null,
  linked_task_id uuid references public.tasks(id) on delete set null,
  status text not null default 'planned',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day_of_week text not null,
  title text not null,
  start_time time,
  end_time time,
  subject_id uuid references public.subjects(id) on delete set null,
  location text,
  type text not null default 'other',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table public.routines enable row level security;
alter table public.routine_completions enable row level security;
alter table public.schedule_blocks enable row level security;
alter table public.timetable_entries enable row level security;

drop policy if exists "Users can select their own routines" on public.routines;
create policy "Users can select their own routines"
on public.routines for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own routines" on public.routines;
create policy "Users can insert their own routines"
on public.routines for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own routines" on public.routines;
create policy "Users can update their own routines"
on public.routines for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own routines" on public.routines;
create policy "Users can delete their own routines"
on public.routines for delete to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can select their own routine completions" on public.routine_completions;
create policy "Users can select their own routine completions"
on public.routine_completions for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own routine completions" on public.routine_completions;
create policy "Users can insert their own routine completions"
on public.routine_completions for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own routine completions" on public.routine_completions;
create policy "Users can update their own routine completions"
on public.routine_completions for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own routine completions" on public.routine_completions;
create policy "Users can delete their own routine completions"
on public.routine_completions for delete to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can select their own schedule blocks" on public.schedule_blocks;
create policy "Users can select their own schedule blocks"
on public.schedule_blocks for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own schedule blocks" on public.schedule_blocks;
create policy "Users can insert their own schedule blocks"
on public.schedule_blocks for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own schedule blocks" on public.schedule_blocks;
create policy "Users can update their own schedule blocks"
on public.schedule_blocks for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own schedule blocks" on public.schedule_blocks;
create policy "Users can delete their own schedule blocks"
on public.schedule_blocks for delete to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can select their own timetable entries" on public.timetable_entries;
create policy "Users can select their own timetable entries"
on public.timetable_entries for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own timetable entries" on public.timetable_entries;
create policy "Users can insert their own timetable entries"
on public.timetable_entries for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own timetable entries" on public.timetable_entries;
create policy "Users can update their own timetable entries"
on public.timetable_entries for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own timetable entries" on public.timetable_entries;
create policy "Users can delete their own timetable entries"
on public.timetable_entries for delete to authenticated
using (auth.uid() = user_id);
