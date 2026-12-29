import { supabase } from '../lib/supabase';
import { STORAGE_BUCKETS } from '../lib/constants';
import { removePrivateFile, sanitizeFileName, uploadPrivateFile } from '../lib/files';

export async function fetchTeacherAssignments(teacherId, classroomId = null) {
  if (!supabase) throw new Error('Supabase is not configured.');

  let query = supabase
    .from('assignments')
    .select(`
      id,
      classroom_id,
      teacher_id,
      title,
      description,
      due_at,
      max_marks,
      allow_resubmission,
      attachment_path,
      attachment_name,
      attachment_mime,
      attachment_size,
      created_at,
      updated_at,
      classroom:classrooms (
        id,
        name,
        subject,
        classroom_members ( count )
      ),
      assignment_submissions ( count )
    `)
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false });

  if (classroomId) {
    query = query.eq('classroom_id', classroomId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message || 'Could not load assignments.');

  return (data || []).map((row) => {
    const enrolledCount = row.classroom?.classroom_members?.[0]?.count ?? 0;
    const submittedCount = row.assignment_submissions?.[0]?.count ?? 0;
    return {
      ...row,
      enrolledCount,
      submittedCount,
      pendingCount: Math.max(0, enrolledCount - submittedCount),
    };
  });
}

export async function createAssignment({
  teacherId,
  classroomId,
  title,
  description,
  dueAt,
  maxMarks,
  allowResubmission,
  file,
}) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data: created, error } = await supabase
    .from('assignments')
    .insert({
      teacher_id: teacherId,
      classroom_id: classroomId,
      title: title.trim(),
      description: (description || '').trim(),
      due_at: dueAt,
      max_marks: maxMarks !== '' && maxMarks !== null && maxMarks !== undefined ? Number(maxMarks) : null,
      allow_resubmission: Boolean(allowResubmission),
    })
    .select()
    .single();

  if (error) throw new Error(error.message || 'Could not create assignment.');

  if (file) {
    const filePath = `${classroomId}/${created.id}/${Date.now()}_${sanitizeFileName(file.name)}`;
    const uploaded = await uploadPrivateFile({
      bucket: STORAGE_BUCKETS.ASSIGNMENT_ATTACHMENTS,
      path: filePath,
      file,
    });

    const { data: updated, error: updateErr } = await supabase
      .from('assignments')
      .update({
        attachment_path: uploaded.path,
        attachment_name: uploaded.name,
        attachment_mime: uploaded.mime,
        attachment_size: uploaded.size,
      })
      .eq('id', created.id)
      .select()
      .single();

    if (updateErr) throw new Error(updateErr.message || 'File uploaded, but metadata update failed.');
    return updated;
  }

  return created;
}

export async function updateAssignment(
  assignment,
  { classroomId, title, description, dueAt, maxMarks, allowResubmission, file, removeExistingFile }
) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload = {
    classroom_id: classroomId || assignment.classroom_id,
    title: title.trim(),
    description: (description || '').trim(),
    due_at: dueAt,
    max_marks: maxMarks !== '' && maxMarks !== null && maxMarks !== undefined ? Number(maxMarks) : null,
    allow_resubmission: Boolean(allowResubmission),
  };

  if (removeExistingFile && assignment.attachment_path && !file) {
    await removePrivateFile(STORAGE_BUCKETS.ASSIGNMENT_ATTACHMENTS, assignment.attachment_path);
    payload.attachment_path = null;
    payload.attachment_name = null;
    payload.attachment_mime = null;
    payload.attachment_size = null;
  }

  if (file) {
    if (assignment.attachment_path) {
      await removePrivateFile(STORAGE_BUCKETS.ASSIGNMENT_ATTACHMENTS, assignment.attachment_path);
    }
    const targetClassroom = classroomId || assignment.classroom_id;
    const filePath = `${targetClassroom}/${assignment.id}/${Date.now()}_${sanitizeFileName(file.name)}`;
    const uploaded = await uploadPrivateFile({
      bucket: STORAGE_BUCKETS.ASSIGNMENT_ATTACHMENTS,
      path: filePath,
      file,
    });
    payload.attachment_path = uploaded.path;
    payload.attachment_name = uploaded.name;
    payload.attachment_mime = uploaded.mime;
    payload.attachment_size = uploaded.size;
  }

  const { data, error } = await supabase
    .from('assignments')
    .update(payload)
    .eq('id', assignment.id)
    .select()
    .single();

  if (error) throw new Error(error.message || 'Could not update assignment.');
  return data;
}

export async function deleteAssignment(assignment) {
  if (!supabase) throw new Error('Supabase is not configured.');

  if (assignment.attachment_path) {
    await removePrivateFile(STORAGE_BUCKETS.ASSIGNMENT_ATTACHMENTS, assignment.attachment_path);
  }

  const { error } = await supabase.from('assignments').delete().eq('id', assignment.id);
  if (error) throw new Error(error.message || 'Could not delete assignment.');
}

export async function fetchStudentAssignments(studentId, classroomId = null) {
  if (!supabase) throw new Error('Supabase is not configured.');

  let query = supabase
    .from('assignments')
    .select(`
      id,
      classroom_id,
      teacher_id,
      title,
      description,
      due_at,
      max_marks,
      allow_resubmission,
      attachment_path,
      attachment_name,
      attachment_mime,
      attachment_size,
      created_at,
      classroom:classrooms ( id, name, subject ),
      assignment_submissions (
        id,
        student_id,
        comment,
        file_path,
        file_name,
        file_mime,
        file_size,
        status,
        marks_awarded,
        feedback,
        submitted_at,
        updated_at
      )
    `)
    .order('due_at', { ascending: true });

  if (classroomId) {
    query = query.eq('classroom_id', classroomId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message || 'Could not load assignments.');

  return (data || []).map((row) => {
    const mySubmission =
      (row.assignment_submissions || []).find((s) => s.student_id === studentId) || null;
    return {
      ...row,
      mySubmission,
      displayStatus: mySubmission ? mySubmission.status : 'not_submitted',
    };
  });
}
