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
