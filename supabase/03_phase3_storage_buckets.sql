-- =============================================================================
-- ClassBridge — Private Storage Buckets & Storage RLS Policies
-- (Covers Assignment Attachments, Student Submissions & Study Materials)
-- =============================================================================
-- Prerequisite: Run 01_profiles.sql and 02_phase2_schema_and_rls.sql first.
-- Run this script once in:
--   Supabase Dashboard -> SQL Editor -> New query -> Run
--
-- Path conventions enforced by policies:
--   assignment-attachments : {classroom_id}/{assignment_id}/{filename}
--   study-materials        : {classroom_id}/{material_id}/{filename}
--   student-submissions    : {assignment_id}/{student_id}/{filename}
--
-- Max file size: 15 MB (15728640 bytes)
-- All buckets are PRIVATE — files are downloaded via short-lived signed URLs.
-- =============================================================================

-- 1. Create / update private buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'assignment-attachments',
    'assignment-attachments',
    false,
    15728640,
    array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'text/plain'
    ]
  ),
  (
    'student-submissions',
    'student-submissions',
    false,
    15728640,
    array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'text/plain'
    ]
  ),
  (
    'study-materials',
    'study-materials',
    false,
    15728640,
    array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'text/plain'
    ]
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Assignment Attachments Policies
drop policy if exists "aa_select" on storage.objects;
drop policy if exists "aa_insert" on storage.objects;
drop policy if exists "aa_update" on storage.objects;
drop policy if exists "aa_delete" on storage.objects;

create policy "aa_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'assignment-attachments'
    and (
      public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
      or public.is_classroom_student(public.try_parse_uuid((storage.foldername(name))[1]))
    )
  );

create policy "aa_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'assignment-attachments'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  );

create policy "aa_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'assignment-attachments'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  )
  with check (
    bucket_id = 'assignment-attachments'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  );

create policy "aa_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'assignment-attachments'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  );

-- 3. Study Materials Policies
drop policy if exists "sm_select" on storage.objects;
drop policy if exists "sm_insert" on storage.objects;
drop policy if exists "sm_update" on storage.objects;
drop policy if exists "sm_delete" on storage.objects;

create policy "sm_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'study-materials'
    and (
      public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
      or public.is_classroom_student(public.try_parse_uuid((storage.foldername(name))[1]))
    )
  );

create policy "sm_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'study-materials'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  );

create policy "sm_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'study-materials'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  )
  with check (
    bucket_id = 'study-materials'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  );

create policy "sm_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'study-materials'
    and public.is_classroom_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
  );

-- 4. Student Submissions Policies (STRICT private per student + classroom teacher)
drop policy if exists "ss_select" on storage.objects;
drop policy if exists "ss_insert" on storage.objects;
drop policy if exists "ss_update" on storage.objects;
drop policy if exists "ss_delete" on storage.objects;

create policy "ss_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'student-submissions'
    and (
      (
        public.try_parse_uuid((storage.foldername(name))[2]) = (select auth.uid())
        and public.is_assignment_student(public.try_parse_uuid((storage.foldername(name))[1]))
      )
      or public.is_assignment_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
    )
  );

create policy "ss_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'student-submissions'
    and public.try_parse_uuid((storage.foldername(name))[2]) = (select auth.uid())
    and public.is_assignment_student(public.try_parse_uuid((storage.foldername(name))[1]))
  );

create policy "ss_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'student-submissions'
    and public.try_parse_uuid((storage.foldername(name))[2]) = (select auth.uid())
    and public.is_assignment_student(public.try_parse_uuid((storage.foldername(name))[1]))
  )
  with check (
    bucket_id = 'student-submissions'
    and public.try_parse_uuid((storage.foldername(name))[2]) = (select auth.uid())
    and public.is_assignment_student(public.try_parse_uuid((storage.foldername(name))[1]))
  );

create policy "ss_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'student-submissions'
    and (
      public.try_parse_uuid((storage.foldername(name))[2]) = (select auth.uid())
      or public.is_assignment_teacher(public.try_parse_uuid((storage.foldername(name))[1]))
    )
  );
