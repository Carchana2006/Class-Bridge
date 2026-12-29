export async function shareClassroomCode({ name, subject, joinCode }) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const message = `Join my ClassBridge classroom!\n\nClass: ${name}${subject ? ` (${subject})` : ''}\nJoin Code: ${joinCode}${origin ? `\nOpen: ${origin}/login/student` : ''}`;

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: `Join ${name} on ClassBridge`,
        text: message,
      });
      return { method: 'share' };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { method: 'cancelled' };
      }
    }
  }

  try {
    await navigator.clipboard.writeText(message);
    return { method: 'clipboard' };
  } catch {
    return { method: 'fallback', message };
  }
}
