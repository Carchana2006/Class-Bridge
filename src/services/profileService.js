import { supabase } from '../lib/supabase';

export async function updateMyProfile({ userId, role, fullName, extraId, departmentOrClass }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload =
    role === 'teacher'
      ? {
          full_name: fullName.trim(),
          teacher_id: extraId?.trim() || null,
          department: departmentOrClass?.trim() || null,
        }
      : {
          full_name: fullName.trim(),
          student_id: extraId?.trim() || null,
          class_name: departmentOrClass?.trim() || null,
        };

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('id, email, full_name, role, teacher_id, student_id, department, class_name, created_at')
    .single();

  if (error) {
    throw new Error(error.message || 'Could not update profile.');
  }

  return data;
}
