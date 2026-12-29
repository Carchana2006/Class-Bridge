import { supabase } from '../lib/supabase';
import { STORAGE_BUCKETS } from '../lib/constants';
import { removePrivateFile, sanitizeFileName, uploadPrivateFile } from '../lib/files';

export async function fetchTeacherMaterials(teacherId, classroomId = null) {
  if (!supabase) throw new Error('Supabase is not configured.');

  let query = supabase
    .from('study_materials')
    .select(`
      id,
      classroom_id,
      teacher_id,
      title,
      description,
      file_path,
      file_name,
      file_mime,
      file_size,
      created_at,
      updated_at,
      classroom:classrooms ( id, name, subject )
    `)
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false });

  if (classroomId) {
    query = query.eq('classroom_id', classroomId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message || 'Could not load study materials.');
  return data || [];
}

export async function fetchStudentMaterials(classroomId = null, limit = null) {
  if (!supabase) throw new Error('Supabase is not configured.');

  let query = supabase
    .from('study_materials')
    .select(`
      id,
      classroom_id,
      title,
      description,
      file_path,
      file_name,
      file_mime,
      file_size,
      created_at,
      classroom:classrooms ( id, name, subject )
    `)
    .order('created_at', { ascending: false });

  if (classroomId) {
    query = query.eq('classroom_id', classroomId);
  }
  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message || 'Could not load study materials.');
  return data || [];
}

export async function createStudyMaterial({ teacherId, classroomId, title, description, file }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!file) throw new Error('Please choose a file to upload.');

  const tempId = crypto.randomUUID();
  const path = `${classroomId}/${tempId}/${Date.now()}_${sanitizeFileName(file.name)}`;
  const uploaded = await uploadPrivateFile({
    bucket: STORAGE_BUCKETS.STUDY_MATERIALS,
    path,
    file,
  });

  const { data, error } = await supabase
    .from('study_materials')
    .insert({
      id: tempId,
      teacher_id: teacherId,
      classroom_id: classroomId,
      title: title.trim(),
      description: (description || '').trim(),
      file_path: uploaded.path,
      file_name: uploaded.name,
      file_mime: uploaded.mime,
      file_size: uploaded.size,
    })
    .select(`
      id,
      classroom_id,
      teacher_id,
      title,
      description,
      file_path,
      file_name,
      file_mime,
      file_size,
      created_at,
      classroom:classrooms ( id, name, subject )
    `)
    .single();

  if (error) {
    await removePrivateFile(STORAGE_BUCKETS.STUDY_MATERIALS, uploaded.path);
    throw new Error(error.message || 'Could not save study material.');
  }

  return data;
}

export async function updateStudyMaterial(material, { classroomId, title, description, file }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload = {
    classroom_id: classroomId || material.classroom_id,
    title: title.trim(),
    description: (description || '').trim(),
  };

  if (file) {
    const targetClassroom = classroomId || material.classroom_id;
    const newPath = `${targetClassroom}/${material.id}/${Date.now()}_${sanitizeFileName(file.name)}`;
    const uploaded = await uploadPrivateFile({
      bucket: STORAGE_BUCKETS.STUDY_MATERIALS,
      path: newPath,
      file,
    });
    if (material.file_path) {
      await removePrivateFile(STORAGE_BUCKETS.STUDY_MATERIALS, material.file_path);
    }
    payload.file_path = uploaded.path;
    payload.file_name = uploaded.name;
    payload.file_mime = uploaded.mime;
    payload.file_size = uploaded.size;
  }

  const { data, error } = await supabase
    .from('study_materials')
    .update(payload)
    .eq('id', material.id)
    .select()
    .single();

  if (error) throw new Error(error.message || 'Could not update study material.');
  return data;
}

export async function deleteStudyMaterial(material) {
  if (!supabase) throw new Error('Supabase is not configured.');

  if (material.file_path) {
    await removePrivateFile(STORAGE_BUCKETS.STUDY_MATERIALS, material.file_path);
  }

  const { error } = await supabase.from('study_materials').delete().eq('id', material.id);
  if (error) throw new Error(error.message || 'Could not delete study material.');
}
