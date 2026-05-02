alter table public.subjects
add column if not exists exam_date date,
add column if not exists difficulty text default 'Medium',
add column if not exists description text;
