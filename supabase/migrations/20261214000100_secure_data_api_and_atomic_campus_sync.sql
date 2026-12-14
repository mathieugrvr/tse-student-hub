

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
