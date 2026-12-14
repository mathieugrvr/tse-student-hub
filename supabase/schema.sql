-- Campus database schema (Supabase / PostgreSQL)
-- Run this file in Supabase SQL Editor. Every user can access only their own rows.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Étudiant',
  institution text,
  study_program text,
  study_year text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  code text,
  color text not null default '#c8f169',
  coefficient numeric(6,2) not null default 1 check (coefficient > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  details text,
  due_at timestamptz,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.schedule_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  weekday smallint not null check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  location text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  score numeric(5,2) not null check (score between 0 and 20),
  weight numeric(7,3) not null default 1 check (weight > 0),
  created_at timestamptz not null default now()
);

create index if not exists courses_user_id_idx on public.courses(user_id);
create index if not exists tasks_user_due_idx on public.tasks(user_id, due_at);
create index if not exists sessions_user_weekday_idx on public.schedule_sessions(user_id, weekday, starts_at);
create index if not exists grades_user_course_idx on public.grades(user_id, course_id);

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.tasks enable row level security;
alter table public.schedule_sessions enable row level security;
alter table public.grades enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "Users manage own courses" on public.courses;
create policy "Users manage own courses" on public.courses
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Users manage own tasks" on public.tasks;
create policy "Users manage own tasks" on public.tasks
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Users manage own schedule" on public.schedule_sessions;
create policy "Users manage own schedule" on public.schedule_sessions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Users manage own grades" on public.grades;
create policy "Users manage own grades" on public.grades
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Create a profile automatically when a student signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', 'Étudiant'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Data API privileges: RLS remains the row-level authorization boundary.
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.profiles, public.courses, public.tasks,
  public.schedule_sessions, public.grades
to authenticated;

-- The profile trigger invokes this internally; it must not be callable as a public RPC.
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Index the child-side foreign keys for efficient course deletion and joins.
create index if not exists tasks_course_id_idx on public.tasks(course_id);
create index if not exists schedule_sessions_course_id_idx on public.schedule_sessions(course_id);
create index if not exists grades_course_id_idx on public.grades(course_id);

-- Atomic snapshot sync. SECURITY INVOKER is intentional: RLS and table grants remain active.
create or replace function public.campus_sync_snapshot(
  p_courses jsonb default '[]'::jsonb,
  p_tasks jsonb default '[]'::jsonb,
  p_sessions jsonb default '[]'::jsonb,
  p_grades jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if jsonb_typeof(coalesce(p_courses, '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_tasks, '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_sessions, '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_grades, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid snapshot format' using errcode = '22023';
  end if;
  if jsonb_array_length(coalesce(p_courses, '[]'::jsonb)) > 500
     or jsonb_array_length(coalesce(p_tasks, '[]'::jsonb)) > 1000
     or jsonb_array_length(coalesce(p_sessions, '[]'::jsonb)) > 500
     or jsonb_array_length(coalesce(p_grades, '[]'::jsonb)) > 1000 then
    raise exception 'Snapshot limit exceeded' using errcode = '22023';
  end if;

  delete from public.grades where user_id = v_user_id;
  delete from public.tasks where user_id = v_user_id;
  delete from public.schedule_sessions where user_id = v_user_id;
  delete from public.courses where user_id = v_user_id;

  insert into public.courses (id, user_id, name, code)
  select coalesce(nullif(x.id, '')::uuid, gen_random_uuid()), v_user_id, x.name, nullif(x.code, '')
  from jsonb_to_recordset(coalesce(p_courses, '[]'::jsonb)) as x(id text, name text, code text);

  insert into public.tasks (id, user_id, title, priority, due_at, completed)
  select coalesce(nullif(x.id, '')::uuid, gen_random_uuid()), v_user_id, x.title,
         coalesce(nullif(x.priority, ''), 'normal'),
         nullif(x.due_at, '')::timestamptz, coalesce(x.completed, false)
  from jsonb_to_recordset(coalesce(p_tasks, '[]'::jsonb)) as x(id text, title text, priority text, due_at text, completed boolean);

  insert into public.schedule_sessions (id, user_id, title, weekday, starts_at, ends_at, location)
  select coalesce(nullif(x.id, '')::uuid, gen_random_uuid()), v_user_id, x.title,
         x.weekday, x.starts_at::time, x.ends_at::time, nullif(x.location, '')
  from jsonb_to_recordset(coalesce(p_sessions, '[]'::jsonb)) as x(id text, title text, weekday smallint, starts_at text, ends_at text, location text);

  insert into public.grades (id, user_id, label, score, weight)
  select coalesce(nullif(x.id, '')::uuid, gen_random_uuid()), v_user_id, x.label, x.score, coalesce(x.weight, 1)
  from jsonb_to_recordset(coalesce(p_grades, '[]'::jsonb)) as x(id text, label text, score numeric, weight numeric);

  return jsonb_build_object(
    'courses', jsonb_array_length(coalesce(p_courses, '[]'::jsonb)),
    'tasks', jsonb_array_length(coalesce(p_tasks, '[]'::jsonb)),
    'sessions', jsonb_array_length(coalesce(p_sessions, '[]'::jsonb)),
    'grades', jsonb_array_length(coalesce(p_grades, '[]'::jsonb))
  );
end;
$$;

revoke all on function public.campus_sync_snapshot(jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.campus_sync_snapshot(jsonb, jsonb, jsonb, jsonb) to authenticated;
