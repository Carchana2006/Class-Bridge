import { supabase } from '../lib/supabase';
import { formatDateTime, isDueSoon } from '../lib/format';

export async function fetchNotifications(userId, limit = 25) {
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from('notifications')
    .select('id, title, message, type, link, is_read, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('Could not load notifications:', error.message);
    return [];
  }

  return data || [];
}

export async function markNotificationRead(notificationId) {
  if (!supabase) return;
  await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId);
}

export async function markAllNotificationsRead(userId) {
  if (!supabase || !userId) return;
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
}

// Client-side deadline reminder check for pending student assignments due within 48 hours.
// Uses dedupe_key unique index so each assignment generates at most one reminder.
export async function syncDeadlineReminders(studentId, assignments) {
  if (!supabase || !studentId || !Array.isArray(assignments)) return;

  const upcoming = assignments.filter((a) => !a.mySubmission && isDueSoon(a.due_at, 48));
  if (upcoming.length === 0) return;

  const rows = upcoming.map((a) => ({
    user_id: studentId,
    title: `Deadline approaching: ${a.title}`,
    message: `${a.classroom?.name || 'Classroom'} assignment is due ${formatDateTime(a.due_at)}.`,
    type: 'deadline',
    link: `/student/assignments?highlight=${a.id}`,
    dedupe_key: `deadline:${a.id}`,
  }));

  await supabase.from('notifications').upsert(rows, {
    onConflict: 'user_id,dedupe_key',
    ignoreDuplicates: true,
  });
}
