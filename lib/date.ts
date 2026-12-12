export const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function todayKey() {
  return toDateKey(new Date());
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function parseDateKey(value: string | null | undefined) {
  if (!value || !isValidDateKey(value)) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Accepts "7:05", "07:05" or "0705" and returns "07:05", or null if it is not a valid time. */
export function normalizeTime(value: string) {
  const trimmed = value.trim();
  const match = /^(\d{1,2}):?(\d{2})$/.exec(trimmed);

  if (!match) {
    return null;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours > 23 || minutes > 59) {
    return null;
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function trimTime(value: string | null | undefined) {
  return value?.slice(0, 5) ?? '';
}

export function formatTimeRange(start: string | null | undefined, end: string | null | undefined) {
  const startText = trimTime(start);
  const endText = trimTime(end);

  if (!startText && !endText) {
    return 'Any time';
  }

  if (startText && !endText) {
    return startText;
  }

  return `${startText || '--:--'} – ${endText}`;
}

/** Whole days from today until the given date key (negative when in the past). */
export function daysUntil(value: string | null | undefined) {
  const date = parseDateKey(value);

  if (!date) {
    return null;
  }

  const today = parseDateKey(todayKey()) as Date;
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

export function formatRelativeDate(value: string | null | undefined) {
  if (!value) {
    return 'No date';
  }

  const diff = daysUntil(value);
  const date = parseDateKey(value);

  if (diff === null || !date) {
    return value;
  }

  if (diff === 0) {
    return 'Today';
  }

  if (diff === 1) {
    return 'Tomorrow';
  }

  if (diff === -1) {
    return 'Yesterday';
  }

  if (diff > 1 && diff < 7) {
    return weekdayLabels[date.getDay()];
  }

  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date);
}

export function formatCountdown(value: string | null | undefined) {
  const diff = daysUntil(value);

  if (diff === null) {
    return '';
  }

  if (diff === 0) {
    return 'today';
  }

  if (diff === 1) {
    return 'tomorrow';
  }

  if (diff < 0) {
    return `${Math.abs(diff)} days ago`;
  }

  return `in ${diff} days`;
}

export function formatLongDate(date = new Date()) {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  }).format(date);
}

export function isSameLocalDay(firstDate: Date, secondDate: Date) {
  return (
    firstDate.getFullYear() === secondDate.getFullYear() &&
    firstDate.getMonth() === secondDate.getMonth() &&
    firstDate.getDate() === secondDate.getDate()
  );
}

/** Consecutive days with activity, counting back from today (or yesterday if today has none yet). */
export function calculateStreak(dates: Date[]) {
  const activeDays = new Set(dates.map(toDateKey));
  let cursor = new Date();

  if (!activeDays.has(toDateKey(cursor))) {
    cursor = addDays(cursor, -1);
  }

  let streak = 0;

  while (activeDays.has(toDateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

export function formatMinutes(minutes: number) {
  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();

  if (hour < 12) {
    return 'Good morning';
  }

  if (hour < 18) {
    return 'Good afternoon';
  }

  return 'Good evening';
}
