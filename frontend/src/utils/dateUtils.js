export function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  
  const [year, month, day] = dateStr.split('-').map(Number);
  
  // Create date in LOCAL timezone (not UTC)
  return new Date(year, month - 1, day);
}

export function parseTime(timeStr) {
  if (!timeStr) return { hour: 0, minute: 0, second: 0 };
  
  const parts = timeStr.split(':').map(Number);
  return {
    hour: parts[0] || 0,
    minute: parts[1] || 0,
    second: parts[2] || 0,
  };
}

export function formatDateDisplay(date) {
  if (!date) return '—';
  
  const dateObj = typeof date === 'string' ? parseLocalDate(date) : date;
  if (!dateObj) return '—';
  
  return dateObj.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeDisplay(timeStr) {
  if (!timeStr) return '—';
  
  const time = parseTime(timeStr);
  const hour = String(time.hour).padStart(2, '0');
  const minute = String(time.minute).padStart(2, '0');
  
  return `${hour}:${minute}`;
}

export function formatDateTimeDisplay(dateStr, timeStr) {
  return `${formatDateDisplay(dateStr)} at ${formatTimeDisplay(timeStr)}`;
}

export function formatFullDateTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return '—';
  
  const dateObj = parseLocalDate(dateStr);
  const time = parseTime(timeStr);
  
  // Set the time on the date object (important for display)
  dateObj.setHours(time.hour, time.minute, time.second, 0);
  
  // Use toLocaleString (not toLocaleDateString) to include time
  return dateObj.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isUpcomingDate(dateStr) {
  if (!dateStr) return false;
  
  const appointmentDate = parseLocalDate(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return appointmentDate >= today;
}

export function getDayName(dateStr) {
  if (!dateStr) return '';
  
  const dateObj = parseLocalDate(dateStr);
  return dateObj.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
}