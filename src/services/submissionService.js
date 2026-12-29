import { supabase } from '../lib/supabase';
import { STORAGE_BUCKETS } from '../lib/constants';
import { removePrivateFile, sanitizeFileName, uploadPrivateFile } from '../lib/files';

export async function submitAssignmentWork({ assignment, studentId, file, comment, existingSubmission }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  let fileMeta = existingSubmission
    ? {
        path: existingSubmission.file_path,
        name: existingSubmission.file_name,
        mime: existingSubmission.file_mime,
        size: existingSubmission.file_size,
      }
    : null;

  if (file) {
    if (existingSubmission?.file_path) {
      await removePrivateFile(STORAGE_BUCKETS.STUDENT_SUBMISSIONS, existingSubmission.file_path);
    }
    const path = `${assignment.id}/${studentId}/${Date.now()}_${sanitizeFileName(file.name)}`;
    fileMeta = await uploadPrivateFile({
      bucket: STORAGE_BUCKETS.STUDENT_SUBMISSIONS,
      path,
      file,
    });
  }

  if (!fileMeta) {
    throw new Error('Please upload a file for your submission.');
  }

  if (existingSubmission) {
    const { data, error } = await supabase
      .from('assignment_submissions')
      .update({
        comment: (comment || '').trim(),
        file_path: fileMeta.path,
        file_name: fileMeta.name,
        file_mime: fileMeta.mime,
        file_size: fileMeta.size,
      })
      .eq('id', existingSubmission.id)
      .select()
      .single();

    if (error) throw new Error(error.message || 'Could not replace your submission.');
    return data;
  }

  const { data, error } = await supabase
    .from('assignment_submissions')
    .insert({
      assignment_id: assignment.id,
      student_id: studentId,
      comment: (comment || '').trim(),
      file_path: fileMeta.path,
      file_name: fileMeta.name,
      file_mime: fileMeta.mime,
      file_size: fileMeta.size,
    })
    .select()
    .single();

  if (error) throw new Error(error.message || 'Could not submit your work.');
  return data;
}

export async function fetchStudentSubmissions(studentId) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('assignment_submissions')
    .select(`
      id,
      assignment_id,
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
      updated_at,
      assignment:assignments (
        id,
        title,
        due_at,
        max_marks,
        allow_resubmission,
        classroom:classrooms ( id, name, subject )
      )
    `)
    .eq('student_id', studentId)
    .order('submitted_at', { ascending: false });

  if (error) throw new Error(error.message || 'Could not load your submissions.');
  return data || [];
}

export async function fetchRecentTeacherSubmissions(teacherId, limit = 6) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('assignment_submissions')
    .select(`
      id,
      assignment_id,
      student_id,
      status,
      file_name,
      submitted_at,
      student:profiles!assignment_submissions_student_id_fkey ( id, full_name, email ),
      assignment:assignments!inner (
        id,
        title,
        teacher_id,
        classroom:classrooms ( id, name )
      )
    `)
    .eq('assignment.teacher_id', teacherId)
    .order('submitted_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message || 'Could not load recent submissions.');
  return data || [];
}

export async function fetchAssignmentTracking(assignmentId) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data: assignment, error: aErr } = await supabase
    .from('assignments')
    .select(`
      id,
      classroom_id,
      title,
      due_at,
      max_marks,
      classroom:classrooms ( id, name, subject )
    `)
    .eq('id', assignmentId)
    .single();

  if (aErr) throw new Error(aErr.message || 'Could not load assignment.');

  const [{ data: members, error: mErr }, { data: submissions, error: sErr }] = await Promise.all([
    supabase
      .from('classroom_members')
      .select(`
        student_id,
        joined_at,
        student:profiles!classroom_members_student_id_fkey (
          id,
          full_name,
          email,
          student_id,
          class_name
        )
      `)
      .eq('classroom_id', assignment.classroom_id),
    supabase
      .from('assignment_submissions')
      .select(`
        id,
        assignment_id,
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
      `)
      .eq('assignment_id', assignmentId),
  ]);

  if (mErr) throw new Error(mErr.message || 'Could not load enrolled students.');
  if (sErr) throw new Error(sErr.message || 'Could not load submissions.');

  const submissionByStudent = new Map((submissions || []).map((s) => [s.student_id, s]));

  const rows = (members || [])
    .filter((m) => m.student)
    .map((m) => {
      const sub = submissionByStudent.get(m.student_id) || null;
      return {
        studentId: m.student_id,
        studentName: m.student.full_name,
        studentEmail: m.student.email,
        studentCode: m.student.student_id || '',
        submission: sub,
        status: sub ? sub.status : 'not_submitted',
      };
    })
    .sort((a, b) => a.studentName.localeCompare(b.studentName));

  const summary = {
    totalStudents: rows.length,
    submitted: rows.filter((r) => r.status === 'submitted' || r.status === 'returned').length,
    late: rows.filter((r) => r.status === 'late').length,
    notSubmitted: rows.filter((r) => r.status === 'not_submitted').length,
  };

  return { assignment, rows, summary };
}

export async function returnSubmission(submissionId, { marksAwarded, feedback }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('assignment_submissions')
    .update({
      status: 'returned',
      marks_awarded:
        marksAwarded !== '' && marksAwarded !== null && marksAwarded !== undefined
          ? Number(marksAwarded)
          : null,
      feedback: (feedback || '').trim(),
    })
    .eq('id', submissionId)
    .select()
    .single();

  if (error) throw new Error(error.message || 'Could not return submission.');
  return data;
}
