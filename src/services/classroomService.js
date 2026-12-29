import { supabase } from '../lib/supabase';

export async function generateUniqueJoinCode() {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('generate_classroom_code');
  if (error) throw new Error(error.message || 'Could not generate classroom code.');
  return data;
}

export async function fetchTeacherClassrooms(teacherId) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('classrooms')
    .select(`
      id,
      teacher_id,
      name,
      subject,
      description,
      join_code,
      created_at,
      updated_at,
      classroom_members ( count ),
      assignments ( count )
    `)
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message || 'Failed to load classrooms.');

  return (data || []).map((row) => ({
    ...row,
    studentCount: row.classroom_members?.[0]?.count ?? 0,
    assignmentCount: row.assignments?.[0]?.count ?? 0,
  }));
}

export async function fetchClassroomById(classroomId) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('classrooms')
    .select(`
      id,
      teacher_id,
      name,
      subject,
      description,
      join_code,
      created_at,
      updated_at,
      teacher:profiles!classrooms_teacher_id_fkey ( id, full_name, email, department )
    `)
    .eq('id', classroomId)
    .single();

  if (error) throw new Error(error.message || 'Classroom not found or access denied.');
  return data;
}

export async function createClassroom({ teacherId, name, subject, description, joinCode }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const finalCode = (joinCode || (await generateUniqueJoinCode())).trim().toUpperCase();

  const { data, error } = await supabase
    .from('classrooms')
    .insert({
      teacher_id: teacherId,
      name: name.trim(),
      subject: subject.trim(),
      description: (description || '').trim(),
      join_code: finalCode,
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('That joining code is already in use. Please generate a new one.');
    }
    throw new Error(error.message || 'Could not create classroom.');
  }

  return data;
}

export async function updateClassroom(classroomId, { name, subject, description, joinCode }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload = {
    name: name.trim(),
    subject: subject.trim(),
    description: (description || '').trim(),
  };
  if (joinCode) {
    payload.join_code = joinCode.trim().toUpperCase();
  }

  const { data, error } = await supabase
    .from('classrooms')
    .update(payload)
    .eq('id', classroomId)
    .select()
    .single();

  if (error) throw new Error(error.message || 'Could not update classroom.');
  return data;
}

export async function deleteClassroom(classroomId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('classrooms').delete().eq('id', classroomId);
  if (error) throw new Error(error.message || 'Could not delete classroom.');
}

export async function fetchClassroomMembers(classroomId) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('classroom_members')
    .select(`
      id,
      classroom_id,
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
    .eq('classroom_id', classroomId)
    .order('joined_at', { ascending: false });

  if (error) throw new Error(error.message || 'Could not load enrolled students.');
  return data || [];
}

export async function removeStudentFromClassroom(classroomId, studentId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase
    .from('classroom_members')
    .delete()
    .eq('classroom_id', classroomId)
    .eq('student_id', studentId);

  if (error) throw new Error(error.message || 'Could not remove student.');
}

export async function fetchStudentClassrooms(studentId) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('classroom_members')
    .select(`
      id,
      joined_at,
      classroom:classrooms (
        id,
        teacher_id,
        name,
        subject,
        description,
        join_code,
        created_at,
        teacher:profiles!classrooms_teacher_id_fkey ( id, full_name, email, department ),
        assignments ( count ),
        study_materials ( count )
      )
    `)
    .eq('student_id', studentId)
    .order('joined_at', { ascending: false });

  if (error) throw new Error(error.message || 'Could not load your classrooms.');

  return (data || [])
    .filter((row) => row.classroom)
    .map((row) => ({
      membershipId: row.id,
      joinedAt: row.joined_at,
      ...row.classroom,
      assignmentCount: row.classroom.assignments?.[0]?.count ?? 0,
      materialCount: row.classroom.study_materials?.[0]?.count ?? 0,
    }));
}

export async function joinClassroomByCode(joinCode) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('join_classroom_by_code', {
    p_join_code: joinCode.trim().toUpperCase(),
  });
  if (error) throw new Error(error.message || 'Could not join classroom.');
  return data;
}

export async function leaveClassroom(classroomId, studentId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase
    .from('classroom_members')
    .delete()
    .eq('classroom_id', classroomId)
    .eq('student_id', studentId);

  if (error) throw new Error(error.message || 'Could not leave classroom.');
}
