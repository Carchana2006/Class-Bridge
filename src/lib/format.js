export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const diffMs = date.getTime() - Date.now();
  const absSec = Math.round(Math.abs(diffMs) / 1000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

  if (absSec < 60) return rtf.format(Math.round(diffMs / 1000), 'second');
  const absMin = Math.round(absSec / 60);
  if (absMin < 60) return rtf.format(Math.round(diffMs / 60000), 'minute');
  const absHr = Math.round(absMin / 60);
  if (absHr < 24) return rtf.format(Math.round(diffMs / 3600000), 'hour');
  const absDay = Math.round(absHr / 24);
  if (absDay < 30) return rtf.format(Math.round(diffMs / 86400000), 'day');
  return formatDate(isoString);
}

export function toDateAndTimeInputs(isoString) {
  if (!isoString) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(23, 59, 0, 0);
    return toDateAndTimeInputs(tomorrow.toISOString());
  }
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    dueDate: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    dueTime: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

export function combineDateAndTime(dueDate, dueTime = '23:59') {
  if (!dueDate) return null;
  const safeTime = dueTime || '23:59';
  const combined = new Date(`${dueDate}T${safeTime}:00`);
  if (Number.isNaN(combined.getTime())) return null;
  return combined.toISOString();
}

export function isPastDeadline(dueAt) {
  if (!dueAt) return false;
  return new Date(dueAt).getTime() < Date.now();
}

export function isDueSoon(dueAt, hours = 48) {
  if (!dueAt) return false;
  const diff = new Date(dueAt).getTime() - Date.now();
  return diff > 0 && diff <= hours * 60 * 60 * 1000;
}

export function getSubmissionStatusMeta(status) {
  switch (status) {
    case 'submitted':
      return { label: 'Submitted', variant: 'success' };
    case 'late':
      return { label: 'Late', variant: 'warning' };
    case 'returned':
      return { label: 'Returned', variant: 'info' };
    default:
      return { label: 'Not Submitted', variant: 'neutral' };
  }
}
