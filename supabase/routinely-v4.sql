-- Routinely v4: recurring self-care routines (nails, hair, shower, cleaning...).
create table if not exists public.care_routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  icon text not null default 'event-repeat',
  interval_days integer not null default 7 check (interval_days between 1 and 365),
  last_done_at timestamptz,
  previous_done_at timestamptz,
  done_count integer not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists care_routines_user_idx on public.care_routines (user_id);
alter table public.care_routines enable row level security;

drop policy if exists "Users manage their own care routines" on public.care_routines;
create policy "Users manage their own care routines" on public.care_routines
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
