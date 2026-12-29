-- =============================================================================
-- ClassBridge — Full Relational Schema, Helpers, Triggers & RLS Policies
-- (Covers Phases 2, 3, 4, 5 & 6)
-- =============================================================================
-- Prerequisite: Run 01_profiles.sql first.
-- Run this script once in:
--   Supabase Dashboard -> SQL Editor -> New query -> Run
--
-- Safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS).
-- =============================================================================

-- Required for gen_random_uuid()
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. ENUMS & UTILITY FUNCTIONS
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'submission_status' and n.nspname = 'public'
  ) then
    create type public.submission_status as enum ('submitted', 'late', 'returned');
  end if;
end
$$;

-- Updated-at timestamp helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Safe UUID parser for storage path checks (returns NULL instead of throwing)
create or replace function public.try_parse_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  if p_text is null or p_text = '' then
    return null;
  end if;
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

-- Unique 6-character alphanumeric classroom code (omits O, 0, I, 1 for readability)
create or replace function public.generate_classroom_code()
returns text
language plpgsql
set search_path = ''
as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i integer;
  attempts integer := 0;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    end loop;

    exit when not exists (
      select 1 from public.classrooms c where c.join_code = code
    );

    attempts := attempts + 1;
    if attempts > 50 then
      raise exception 'Unable to generate a unique classroom code. Please try again.';
    end if;
  end loop;

  return code;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. TABLES
-- -----------------------------------------------------------------------------

-- Classrooms (Phase 2)
create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  subject text not null check (char_length(trim(subject)) between 2 and 100),
  description text not null default '',
  join_code text not null unique check (join_code = upper(join_code) and char_length(join_code) between 5 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_classrooms_teacher_id on public.classrooms (teacher_id);
create index if not exists idx_classrooms_join_code on public.classrooms (join_code);

drop trigger if exists trg_classrooms_updated_at on public.classrooms;
create trigger trg_classrooms_updated_at
  before update on public.classrooms
  for each row execute function public.set_updated_at();

-- Classroom memberships (Phase 2 & 4)
create table if not exists public.classroom_members (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (classroom_id, student_id)
);

create index if not exists idx_classroom_members_classroom on public.classroom_members (classroom_id);
create index if not exists idx_classroom_members_student on public.classroom_members (student_id);

-- Assignments (Phase 3)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  description text not null default '',
  due_at timestamptz not null,
  max_marks numeric(6, 2) check (max_marks is null or (max_marks > 0 and max_marks <= 10000)),
  allow_resubmission boolean not null default true,
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  attachment_size bigint check (attachment_size is null or attachment_size >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assignments_classroom on public.assignments (classroom_id);
create index if not exists idx_assignments_teacher on public.assignments (teacher_id);
create index if not exists idx_assignments_due_at on public.assignments (due_at);

drop trigger if exists trg_assignments_updated_at on public.assignments;
create trigger trg_assignments_updated_at
  before update on public.assignments
  for each row execute function public.set_updated_at();

-- Assignment submissions (Phase 5)
create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  comment text not null default '',
  file_path text not null,
  file_name text not null,
  file_mime text,
  file_size bigint check (file_size is null or file_size >= 0),
  status public.submission_status not null default 'submitted',
  marks_awarded numeric(6, 2) check (marks_awarded is null or marks_awarded >= 0),
  feedback text not null default '',
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

create index if not exists idx_submissions_assignment on public.assignment_submissions (assignment_id);
create index if not exists idx_submissions_student on public.assignment_submissions (student_id);
create index if not exists idx_submissions_status on public.assignment_submissions (status);

-- Study materials (Phase 6)
create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  description text not null default '',
  file_path text not null,
  file_name text not null,
  file_mime text,
  file_size bigint check (file_size is null or file_size >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_materials_classroom on public.study_materials (classroom_id);
create index if not exists idx_materials_teacher on public.study_materials (teacher_id);

drop trigger if exists trg_materials_updated_at on public.study_materials;
create trigger trg_materials_updated_at
  before update on public.study_materials
  for each row execute function public.set_updated_at();

-- In-app notifications (Phase 6)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null check (type in ('assignment', 'material', 'deadline', 'submission', 'classroom')),
  link text,
  dedupe_key text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created on public.notifications (user_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications (user_id) where is_read = false;
create unique index if not exists idx_notifications_dedupe on public.notifications (user_id, dedupe_key) where dedupe_key is not null;

-- -----------------------------------------------------------------------------
-- 3. SECURITY DEFINER HELPER FUNCTIONS (prevent RLS infinite recursion)
-- -----------------------------------------------------------------------------
create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'teacher'
  );
$$;

create or replace function public.is_student()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'student'
  );
$$;

create or replace function public.is_classroom_teacher(p_classroom_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classrooms
    where id = p_classroom_id and teacher_id = (select auth.uid())
  );
$$;

create or replace function public.is_classroom_student(p_classroom_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classroom_members
    where classroom_id = p_classroom_id and student_id = (select auth.uid())
  );
$$;

create or replace function public.is_assignment_teacher(p_assignment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.classrooms c on c.id = a.classroom_id
    where a.id = p_assignment_id and c.teacher_id = (select auth.uid())
  );
$$;

create or replace function public.is_assignment_student(p_assignment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.classroom_members cm on cm.classroom_id = a.classroom_id
    where a.id = p_assignment_id and cm.student_id = (select auth.uid())
  );
$$;

grant execute on function public.is_teacher() to authenticated;
grant execute on function public.is_student() to authenticated;
grant execute on function public.is_classroom_teacher(uuid) to authenticated;
grant execute on function public.is_classroom_student(uuid) to authenticated;
grant execute on function public.is_assignment_teacher(uuid) to authenticated;
grant execute on function public.is_assignment_student(uuid) to authenticated;
grant execute on function public.generate_classroom_code() to authenticated;

-- -----------------------------------------------------------------------------
-- 4. SUBMISSION INTEGRITY TRIGGER (server-enforced status & grading protection)
-- -----------------------------------------------------------------------------
create or replace function public.enforce_submission_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due_at timestamptz;
  v_allow_resub boolean;
  v_max_marks numeric(6, 2);
  v_teacher_id uuid;
begin
  select a.due_at, a.allow_resubmission, a.max_marks, c.teacher_id
    into v_due_at, v_allow_resub, v_max_marks, v_teacher_id
  from public.assignments a
  join public.classrooms c on c.id = a.classroom_id
  where a.id = new.assignment_id;

  if v_due_at is null then
    raise exception 'Assignment not found.';
  end if;

  if tg_op = 'INSERT' then
    -- New submission: status is always calculated on the server
    new.status := case when now() > v_due_at then 'late'::public.submission_status
                       else 'submitted'::public.submission_status end;
    new.submitted_at := now();
    new.updated_at := now();
    new.marks_awarded := null;
    new.feedback := '';
    return new;
  end if;

  -- UPDATE branch
  if (select auth.uid()) = old.student_id then
    -- Student replacing their own submission
    if not v_allow_resub then
      raise exception 'Replacing submissions is disabled for this assignment.';
    end if;
    if now() > v_due_at then
      raise exception 'The deadline has passed. Submissions can no longer be replaced.';
    end if;
    new.assignment_id := old.assignment_id;
    new.student_id := old.student_id;
    new.status := 'submitted'::public.submission_status;
    new.marks_awarded := old.marks_awarded;
    new.feedback := old.feedback;
    new.submitted_at := now();
    new.updated_at := now();
    return new;
  end if;

  if (select auth.uid()) = v_teacher_id then
    -- Teacher reviewing/returning submission: protect student file fields
    if new.marks_awarded is not null and v_max_marks is not null and new.marks_awarded > v_max_marks then
      raise exception 'Marks awarded cannot exceed maximum marks (%).', v_max_marks;
    end if;
    new.assignment_id := old.assignment_id;
    new.student_id := old.student_id;
    new.comment := old.comment;
    new.file_path := old.file_path;
    new.file_name := old.file_name;
    new.file_mime := old.file_mime;
    new.file_size := old.file_size;
    new.submitted_at := old.submitted_at;
    new.updated_at := now();
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_submission_rules on public.assignment_submissions;
create trigger trg_enforce_submission_rules
  before insert or update on public.assignment_submissions
  for each row execute function public.enforce_submission_rules();

-- -----------------------------------------------------------------------------
-- 5. RPC: JOIN CLASSROOM BY CODE (students cannot enumerate all classrooms)
-- -----------------------------------------------------------------------------
create or replace function public.join_classroom_by_code(p_join_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role;
  v_code text := upper(trim(coalesce(p_join_code, '')));
  v_classroom public.classrooms%rowtype;
begin
  if v_uid is null then
    raise exception 'You must be signed in to join a classroom.';
  end if;

  select role into v_role from public.profiles where id = v_uid;
  if v_role is distinct from 'student'::public.user_role then
    raise exception 'Only student accounts can join classrooms with a code.';
  end if;

  if char_length(v_code) < 5 then
    raise exception 'Please enter a valid classroom joining code.';
  end if;

  select * into v_classroom
  from public.classrooms
  where join_code = v_code;

  if not found then
    raise exception 'No classroom found with code "%". Check the code with your teacher.', v_code;
  end if;

  if exists (
    select 1 from public.classroom_members
    where classroom_id = v_classroom.id and student_id = v_uid
  ) then
    raise exception 'You are already enrolled in "%".', v_classroom.name;
  end if;

  insert into public.classroom_members (classroom_id, student_id)
  values (v_classroom.id, v_uid);

  insert into public.notifications (user_id, title, message, type, link)
  values (
    v_uid,
    'Joined classroom',
    'You joined ' || v_classroom.name || ' (' || v_classroom.subject || ').',
    'classroom',
    '/student/classrooms/' || v_classroom.id
  );

  return jsonb_build_object(
    'id', v_classroom.id,
    'name', v_classroom.name,
    'subject', v_classroom.subject,
    'description', v_classroom.description,
    'join_code', v_classroom.join_code
  );
end;
$$;

revoke execute on function public.join_classroom_by_code(text) from public, anon;
grant execute on function public.join_classroom_by_code(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. AUTOMATIC IN-APP NOTIFICATION TRIGGERS
-- -----------------------------------------------------------------------------
create or replace function public.notify_on_new_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class_name text;
begin
  select name into v_class_name from public.classrooms where id = new.classroom_id;

  insert into public.notifications (user_id, title, message, type, link)
  select
    cm.student_id,
    'New assignment: ' || new.title,
    coalesce(v_class_name, 'Your classroom') || ' posted a new assignment due ' ||
      to_char(new.due_at at time zone 'UTC', 'Mon DD, YYYY HH24:MI "UTC"') || '.',
    'assignment',
    '/student/assignments?highlight=' || new.id
  from public.classroom_members cm
  where cm.classroom_id = new.classroom_id;

  return new;
end;
$$;

drop trigger if exists trg_notify_new_assignment on public.assignments;
create trigger trg_notify_new_assignment
  after insert on public.assignments
  for each row execute function public.notify_on_new_assignment();

create or replace function public.notify_on_new_material()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class_name text;
begin
  select name into v_class_name from public.classrooms where id = new.classroom_id;

  insert into public.notifications (user_id, title, message, type, link)
  select
    cm.student_id,
    'New study material: ' || new.title,
    coalesce(v_class_name, 'Your classroom') || ' added "' || new.file_name || '".',
    'material',
    '/student/materials?classroom=' || new.classroom_id
  from public.classroom_members cm
  where cm.classroom_id = new.classroom_id;

  return new;
end;
$$;

drop trigger if exists trg_notify_new_material on public.study_materials;
create trigger trg_notify_new_material
  after insert on public.study_materials
  for each row execute function public.notify_on_new_material();

create or replace function public.notify_on_submission_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_teacher_id uuid;
  v_student_name text;
begin
  select a.title, c.teacher_id
    into v_title, v_teacher_id
  from public.assignments a
  join public.classrooms c on c.id = a.classroom_id
  where a.id = new.assignment_id;

  select full_name into v_student_name from public.profiles where id = new.student_id;

  if tg_op = 'INSERT' then
    -- Confirm to student
    insert into public.notifications (user_id, title, message, type, link)
    values (
      new.student_id,
      'Assignment submitted',
      'Your work for "' || coalesce(v_title, 'Assignment') || '" was received (' || new.status::text || ').',
      'submission',
      '/student/submissions'
    );
    -- Alert teacher
    insert into public.notifications (user_id, title, message, type, link)
    values (
      v_teacher_id,
      'New submission received',
      coalesce(v_student_name, 'A student') || ' submitted "' || coalesce(v_title, 'Assignment') || '".',
      'submission',
      '/teacher/submissions?assignment=' || new.assignment_id
    );
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status and new.status = 'returned' then
    insert into public.notifications (user_id, title, message, type, link)
    values (
      new.student_id,
      'Submission returned',
      'Your teacher reviewed "' || coalesce(v_title, 'Assignment') || '".',
      'submission',
      '/student/submissions'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_submission_change on public.assignment_submissions;
create trigger trg_notify_submission_change
  after insert or update on public.assignment_submissions
  for each row execute function public.notify_on_submission_change();

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY POLICIES
-- -----------------------------------------------------------------------------

-- Extend profiles SELECT so classroom teachers & enrolled students can see each other
drop policy if exists "profiles_select_classroom_peers" on public.profiles;
create policy "profiles_select_classroom_peers"
  on public.profiles
  for select
  to authenticated
  using (
    -- Teachers can read profiles of students in classrooms they own
    exists (
      select 1
      from public.classroom_members cm
      join public.classrooms c on c.id = cm.classroom_id
      where cm.student_id = profiles.id
        and c.teacher_id = (select auth.uid())
    )
    or
    -- Students can read profiles of teachers of classrooms they joined
    exists (
      select 1
      from public.classrooms c
      join public.classroom_members cm on cm.classroom_id = c.id
      where c.teacher_id = profiles.id
        and cm.student_id = (select auth.uid())
    )
  );

-- Classrooms RLS
alter table public.classrooms enable row level security;
drop policy if exists "classrooms_select" on public.classrooms;
drop policy if exists "classrooms_insert" on public.classrooms;
drop policy if exists "classrooms_update" on public.classrooms;
drop policy if exists "classrooms_delete" on public.classrooms;

create policy "classrooms_select"
  on public.classrooms for select to authenticated
  using (teacher_id = (select auth.uid()) or public.is_classroom_student(id));

create policy "classrooms_insert"
  on public.classrooms for insert to authenticated
  with check (teacher_id = (select auth.uid()) and public.is_teacher());

create policy "classrooms_update"
  on public.classrooms for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

create policy "classrooms_delete"
  on public.classrooms for delete to authenticated
  using (teacher_id = (select auth.uid()));

revoke all on public.classrooms from anon, authenticated;
grant select, insert, update, delete on public.classrooms to authenticated;

-- Classroom Members RLS
alter table public.classroom_members enable row level security;
drop policy if exists "members_select" on public.classroom_members;
drop policy if exists "members_delete" on public.classroom_members;

create policy "members_select"
  on public.classroom_members for select to authenticated
  using (student_id = (select auth.uid()) or public.is_classroom_teacher(classroom_id));

-- No direct INSERT grant: students join only via public.join_classroom_by_code()
create policy "members_delete"
  on public.classroom_members for delete to authenticated
  using (student_id = (select auth.uid()) or public.is_classroom_teacher(classroom_id));

revoke all on public.classroom_members from anon, authenticated;
grant select, delete on public.classroom_members to authenticated;

-- Assignments RLS
alter table public.assignments enable row level security;
drop policy if exists "assignments_select" on public.assignments;
drop policy if exists "assignments_insert" on public.assignments;
drop policy if exists "assignments_update" on public.assignments;
drop policy if exists "assignments_delete" on public.assignments;

create policy "assignments_select"
  on public.assignments for select to authenticated
  using (teacher_id = (select auth.uid()) or public.is_classroom_student(classroom_id));

create policy "assignments_insert"
  on public.assignments for insert to authenticated
  with check (teacher_id = (select auth.uid()) and public.is_classroom_teacher(classroom_id));

create policy "assignments_update"
  on public.assignments for update to authenticated
  using (teacher_id = (select auth.uid()) and public.is_classroom_teacher(classroom_id))
  with check (teacher_id = (select auth.uid()) and public.is_classroom_teacher(classroom_id));

create policy "assignments_delete"
  on public.assignments for delete to authenticated
  using (teacher_id = (select auth.uid()));

revoke all on public.assignments from anon, authenticated;
grant select, insert, update, delete on public.assignments to authenticated;

-- Assignment Submissions RLS
alter table public.assignment_submissions enable row level security;
drop policy if exists "submissions_select" on public.assignment_submissions;
drop policy if exists "submissions_insert" on public.assignment_submissions;
drop policy if exists "submissions_update" on public.assignment_submissions;
drop policy if exists "submissions_delete" on public.assignment_submissions;

create policy "submissions_select"
  on public.assignment_submissions for select to authenticated
  using (student_id = (select auth.uid()) or public.is_assignment_teacher(assignment_id));

create policy "submissions_insert"
  on public.assignment_submissions for insert to authenticated
  with check (student_id = (select auth.uid()) and public.is_assignment_student(assignment_id));

create policy "submissions_update"
  on public.assignment_submissions for update to authenticated
  using (
    (student_id = (select auth.uid()) and public.is_assignment_student(assignment_id))
    or public.is_assignment_teacher(assignment_id)
  )
  with check (
    (student_id = (select auth.uid()) and public.is_assignment_student(assignment_id))
    or public.is_assignment_teacher(assignment_id)
  );

create policy "submissions_delete"
  on public.assignment_submissions for delete to authenticated
  using (student_id = (select auth.uid()) or public.is_assignment_teacher(assignment_id));

revoke all on public.assignment_submissions from anon, authenticated;
grant select, insert, update, delete on public.assignment_submissions to authenticated;

-- Study Materials RLS
alter table public.study_materials enable row level security;
drop policy if exists "materials_select" on public.study_materials;
drop policy if exists "materials_insert" on public.study_materials;
drop policy if exists "materials_update" on public.study_materials;
drop policy if exists "materials_delete" on public.study_materials;

create policy "materials_select"
  on public.study_materials for select to authenticated
  using (teacher_id = (select auth.uid()) or public.is_classroom_student(classroom_id));

create policy "materials_insert"
  on public.study_materials for insert to authenticated
  with check (teacher_id = (select auth.uid()) and public.is_classroom_teacher(classroom_id));

create policy "materials_update"
  on public.study_materials for update to authenticated
  using (teacher_id = (select auth.uid()) and public.is_classroom_teacher(classroom_id))
  with check (teacher_id = (select auth.uid()) and public.is_classroom_teacher(classroom_id));

create policy "materials_delete"
  on public.study_materials for delete to authenticated
  using (teacher_id = (select auth.uid()));

revoke all on public.study_materials from anon, authenticated;
grant select, insert, update, delete on public.study_materials to authenticated;

-- Notifications RLS
alter table public.notifications enable row level security;
drop policy if exists "notifications_select" on public.notifications;
drop policy if exists "notifications_insert" on public.notifications;
drop policy if exists "notifications_update" on public.notifications;
drop policy if exists "notifications_delete" on public.notifications;

create policy "notifications_select"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notifications_insert"
  on public.notifications for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "notifications_update"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "notifications_delete"
  on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
