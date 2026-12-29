-- =============================================================================
-- ClassBridge — Profiles Table, Trigger & Row Level Security (Phase 1 / Auth)
-- =============================================================================
-- Run this script once in:
--   Supabase Dashboard -> SQL Editor -> New query -> Run
--
-- Matches the exact columns and user_metadata keys used by:
--   src/contexts/AuthContext.jsx
--     Teacher metadata: full_name, role, teacher_id, department
--     Student metadata: full_name, role, student_id, class_name
-- =============================================================================

-- 1. Role enum (restricts roles strictly to teacher or student)
do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'user_role' and n.nspname = 'public'
  ) then
    create type public.user_role as enum ('teacher', 'student');
  end if;
end
$$;

-- 2. Profiles table linked 1-to-1 with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null,
  teacher_id text,
  student_id text,
  department text,   -- Used by teachers (Subject or department)
  class_name text,   -- Used by students (Class or department)
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);

-- 3. Enable Row Level Security
alter table public.profiles enable row level security;

-- Drop and recreate policies so this script is safe to re-run
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;

-- Authenticated users can read only their own profile
-- (Phase 2 will add teacher visibility for enrolled classroom members.)
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

-- Authenticated users can update only their own profile row
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- 4. Column-level privileges: lock id, role, email, and created_at
-- Users cannot insert profiles directly, delete profiles, or change their role.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, teacher_id, student_id, department, class_name)
  on public.profiles to authenticated;

-- 5. Automatically create a profile row whenever a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role text := lower(trim(meta->>'role'));
  v_full_name text := trim(coalesce(meta->>'full_name', ''));
begin
  if v_role is null or v_role not in ('teacher', 'student') then
    raise exception 'Registration requires a valid role (teacher or student).';
  end if;

  if char_length(v_full_name) < 2 then
    raise exception 'Registration requires a full name of at least 2 characters.';
  end if;

  insert into public.profiles (
    id,
    role,
    full_name,
    email,
    teacher_id,
    student_id,
    department,
    class_name
  )
  values (
    new.id,
    v_role::public.user_role,
    v_full_name,
    new.email,
    case when v_role = 'teacher' then nullif(trim(meta->>'teacher_id'), '') end,
    case when v_role = 'student' then nullif(trim(meta->>'student_id'), '') end,
    case when v_role = 'teacher' then nullif(trim(meta->>'department'), '') end,
    case when v_role = 'student' then nullif(trim(meta->>'class_name'), '') end
  );

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. Optional backfill (ONLY if you already created test users BEFORE running this SQL)
-- Inserts profile rows for existing auth.users that already have role & full_name metadata.
insert into public.profiles (
  id,
  role,
  full_name,
  email,
  teacher_id,
  student_id,
  department,
  class_name
)
select
  u.id,
  lower(trim(u.raw_user_meta_data->>'role'))::public.user_role,
  trim(u.raw_user_meta_data->>'full_name'),
  u.email,
  case when lower(trim(u.raw_user_meta_data->>'role')) = 'teacher'
       then nullif(trim(u.raw_user_meta_data->>'teacher_id'), '') end,
  case when lower(trim(u.raw_user_meta_data->>'role')) = 'student'
       then nullif(trim(u.raw_user_meta_data->>'student_id'), '') end,
  case when lower(trim(u.raw_user_meta_data->>'role')) = 'teacher'
       then nullif(trim(u.raw_user_meta_data->>'department'), '') end,
  case when lower(trim(u.raw_user_meta_data->>'role')) = 'student'
       then nullif(trim(u.raw_user_meta_data->>'class_name'), '') end
from auth.users u
where lower(trim(coalesce(u.raw_user_meta_data->>'role', ''))) in ('teacher', 'student')
  and char_length(trim(coalesce(u.raw_user_meta_data->>'full_name', ''))) >= 2
on conflict (id) do nothing;
