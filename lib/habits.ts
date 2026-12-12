import type { IconName } from '@/components/ui/primitives';
import { addDays, parseDateKey, toDateKey, trimTime, weekdayLabels } from '@/lib/date';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type HabitKind = 'build' | 'quit';
export type RepeatType = 'daily' | 'interval' | 'weekly';
export type CheckInStatus = 'done' | 'late' | 'skipped' | 'slipped';
/** Status of a habit on one day, including states nobody recorded. */
export type ItemStatus = 'done' | 'late' | 'missed' | 'now' | 'overdue' | 'skipped' | 'slipped' | 'upcoming';
export type PartOfDay = 'anytime' | 'afternoon' | 'evening' | 'morning';

export type Habit = {
  anchor_date: string | null;
  color: string | null;
  created_at: string;
  days_of_week: string[] | null;
  description: string | null;
  end_time: string | null;
  icon: string | null;
  id: string;
  interval_days: number | null;
  is_active: boolean;
  kind: HabitKind;
  log_kind: 'run' | null;
  reminder: boolean;
  repeat_type: RepeatType;
  sort_order: number;
  start_time: string | null;
  title: string;
  user_id: string;
};

export type Completion = {
  completion_date: string;
  created_at: string;
  id: string;
  note: string | null;
  routine_id: string;
  status: CheckInStatus;
};

export type HabitInput = Pick<
  Habit,
  | 'anchor_date'
  | 'color'
  | 'days_of_week'
  | 'description'
  | 'end_time'
  | 'icon'
  | 'interval_days'
  | 'is_active'
  | 'kind'
  | 'log_kind'
  | 'reminder'
  | 'repeat_type'
  | 'start_time'
  | 'title'
>;

export type DayItem = { completion: Completion | null; habit: Habit; status: ItemStatus };

export const habitColumns =
  'id,user_id,title,description,kind,icon,color,start_time,end_time,repeat_type,days_of_week,interval_days,anchor_date,reminder,is_active,sort_order,log_kind,created_at';
export const completionColumns = 'id,routine_id,completion_date,status,note,created_at';

export const weekOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ---------------------------------------------------------------------------
// Look: icons, colors, suggestions
// ---------------------------------------------------------------------------

export const habitColors = ['#14B8A6', '#0EA5E9', '#6366F1', '#A855F7', '#EC4899', '#EF4444', '#F97316', '#EAB308', '#22C55E', '#64748B'];

export const habitIcons: IconName[] = [
  'check-circle', 'local-drink', 'directions-run', 'directions-walk', 'fitness-center', 'self-improvement',
  'menu-book', 'edit-note', 'code', 'school', 'bedtime', 'wb-sunny',
  'restaurant', 'local-dining', 'shower', 'spa', 'favorite', 'medication',
  'savings', 'work', 'music-note', 'brush', 'pets', 'park',
  'phonelink-off', 'smoke-free', 'no-drinks', 'fastfood', 'sports-esports', 'coffee',
];

export type HabitSuggestion = { color: string; icon: IconName; logRun?: boolean; time?: string; title: string };

export const buildSuggestions: HabitSuggestion[] = [
  { color: '#0EA5E9', icon: 'local-drink', title: 'Drink water' },
  { color: '#F97316', icon: 'directions-run', logRun: true, time: '06:00', title: 'Morning jog' },
  { color: '#6366F1', icon: 'menu-book', time: '21:00', title: 'Read 20 minutes' },
  { color: '#14B8A6', icon: 'self-improvement', time: '06:30', title: 'Meditate' },
  { color: '#EF4444', icon: 'fitness-center', time: '18:00', title: 'Workout' },
  { color: '#22C55E', icon: 'code', time: '14:00', title: 'Practice coding' },
  { color: '#A855F7', icon: 'bedtime', time: '22:30', title: 'Sleep on time' },
  { color: '#EAB308', icon: 'edit-note', time: '21:30', title: 'Journal' },
  { color: '#64748B', icon: 'phonelink-off', time: '06:00', title: 'No phone first hour' },
  { color: '#0EA5E9', icon: 'shower', title: 'Shower' },
];

export const quitSuggestions: HabitSuggestion[] = [
  { color: '#64748B', icon: 'smoke-free', title: 'Smoking' },
  { color: '#EC4899', icon: 'phonelink-off', title: 'Doom scrolling' },
  { color: '#F97316', icon: 'fastfood', title: 'Junk food' },
  { color: '#A855F7', icon: 'no-drinks', title: 'Alcohol' },
  { color: '#6366F1', icon: 'sports-esports', title: 'Gaming binges' },
  { color: '#EAB308', icon: 'coffee', title: 'Late caffeine' },
];

export function habitColor(habit: Pick<Habit, 'color' | 'kind'>) {
  return habit.color ?? (habit.kind === 'quit' ? '#64748B' : '#14B8A6');
}

export function habitIcon(habit: Pick<Habit, 'icon' | 'kind'>): IconName {
  return (habit.icon as IconName | null) ?? (habit.kind === 'quit' ? 'block' : 'check-circle');
}

// ---------------------------------------------------------------------------
// Time helpers
// ---------------------------------------------------------------------------

export function toMinutes(time: string | null | undefined) {
  const text = trimTime(time);

  if (!text) {
    return null;
  }

  const [hours, minutes] = text.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesNow(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes();
}

export function daysBetween(fromKey: string, toKey: string) {
  const from = parseDateKey(fromKey);
  const to = parseDateKey(toKey);
  return from && to ? Math.round((to.getTime() - from.getTime()) / 86_400_000) : 0;
}

export function partOfDay(habit: Pick<Habit, 'start_time'>): PartOfDay {
  const start = toMinutes(habit.start_time);

  if (start === null) return 'anytime';
  if (start < 12 * 60) return 'morning';
  if (start < 17 * 60) return 'afternoon';
  return 'evening';
}

export const partOfDayLabels: Record<PartOfDay, string> = {
  afternoon: 'Afternoon',
  anytime: 'Any time',
  evening: 'Evening',
  morning: 'Morning',
};

/** Minutes after a habit's time before a check-in counts as late. */
const LATE_GRACE_MINUTES = 60;

function deadline(habit: Habit) {
  return toMinutes(habit.end_time) ?? (toMinutes(habit.start_time) === null ? null : toMinutes(habit.start_time)! + 30);
}

/** Tapping the check button: "done", or "late" once the habit's time plus a grace period has passed. */
export function autoStatus(habit: Habit, dateKey: string, now = new Date()): CheckInStatus {
  if (habit.kind === 'quit') return 'done';

  const today = toDateKey(now);

  if (dateKey < today) return 'late';
  if (dateKey > today) return 'done';

  const end = deadline(habit);
  return end !== null && minutesNow(now) > end + LATE_GRACE_MINUTES ? 'late' : 'done';
}

const isSuccess = (status: CheckInStatus | undefined) => status === 'done' || status === 'late';

// ---------------------------------------------------------------------------
// Occurrence
// ---------------------------------------------------------------------------

/** Index completions by habit, then by date, for fast lookups. */
export function indexCompletions(completions: Completion[]) {
  const map = new Map<string, Map<string, Completion>>();

  for (const completion of completions) {
    let byDate = map.get(completion.routine_id);

    if (!byDate) {
      byDate = new Map();
      map.set(completion.routine_id, byDate);
    }

    byDate.set(completion.completion_date, completion);
  }

  return map;
}

export type CompletionIndex = ReturnType<typeof indexCompletions>;

export function startDate(habit: Habit) {
  return habit.anchor_date ?? habit.created_at.slice(0, 10);
}

function lastSuccessBefore(byDate: Map<string, Completion> | undefined, dateKey: string) {
  let last: string | null = null;

  byDate?.forEach((completion, date) => {
    if (isSuccess(completion.status) && date < dateKey && (!last || date > last)) {
      last = date;
    }
  });

  return last;
}

/**
 * Whether a habit is scheduled on a day. "Every N days" habits are flexible: they come due once
 * N days have passed since they were last done, so a missed day doesn't reset the rhythm.
 */
export function isDueOn(habit: Habit, dateKey: string, index: CompletionIndex) {
  if (!habit.is_active || dateKey < startDate(habit)) {
    return false;
  }

  if (habit.kind === 'quit') {
    return true;
  }

  switch (habit.repeat_type) {
    case 'weekly': {
      const date = parseDateKey(dateKey);
      return !!date && (habit.days_of_week ?? []).includes(weekdayLabels[date.getDay()]);
    }
    case 'interval': {
      const byDate = index.get(habit.id);

      if (byDate?.has(dateKey)) {
        return true;
      }

      const last = lastSuccessBefore(byDate, dateKey);
      return !last || daysBetween(last, dateKey) >= Math.max(1, habit.interval_days ?? 1);
    }
    default:
      return true;
  }
}

export function sortHabits<T extends Pick<Habit, 'sort_order' | 'start_time' | 'title'>>(habits: T[]) {
  return [...habits].sort((first, second) => {
    const a = toMinutes(first.start_time);
    const b = toMinutes(second.start_time);

    if (a !== null && b !== null && a !== b) return a - b;
    if (a === null && b !== null) return 1;
    if (a !== null && b === null) return -1;
    return first.sort_order - second.sort_order || first.title.localeCompare(second.title);
  });
}

export function statusFor(habit: Habit, dateKey: string, index: CompletionIndex, now = new Date()): DayItem {
  const completion = index.get(habit.id)?.get(dateKey) ?? null;
  const today = toDateKey(now);

  if (completion) return { completion, habit, status: completion.status };
  if (dateKey < today) return { completion, habit, status: 'missed' };
  if (dateKey > today || habit.kind === 'quit') return { completion, habit, status: 'upcoming' };

  const start = toMinutes(habit.start_time);
  const end = deadline(habit);
  const minute = minutesNow(now);

  if (start === null) return { completion, habit, status: minute >= 21 * 60 ? 'overdue' : 'upcoming' };
  if (minute < start) return { completion, habit, status: 'upcoming' };
  if (end !== null && minute <= end) return { completion, habit, status: 'now' };
  return { completion, habit, status: 'overdue' };
}

export function buildDay(habits: Habit[], index: CompletionIndex, dateKey: string, now = new Date()) {
  return sortHabits(habits.filter((habit) => isDueOn(habit, dateKey, index))).map((habit) =>
    statusFor(habit, dateKey, index, now),
  );
}

// ---------------------------------------------------------------------------
// Streaks and attempts
// ---------------------------------------------------------------------------

export type Run = {
  /** Why the run ended: a slip (quit habits), a skip/miss, or still going. */
  endedBy: 'missed' | 'ongoing' | 'skipped' | 'slipped';
  end: string;
  length: number;
  start: string;
};

export type StreakInfo = {
  best: number;
  current: number;
  runs: Run[];
  totalDone: number;
  totalDue: number;
};

/**
 * Walks every scheduled day from the habit's start to today. Successful days extend the current
 * run; a skip, slip or missed day closes it. Today only counts once it is checked in.
 */
export function streakInfo(habit: Habit, index: CompletionIndex, now = new Date()): StreakInfo {
  const today = toDateKey(now);
  const byDate = index.get(habit.id);
  const runs: Run[] = [];
  let current = null as Run | null;
  let totalDone = 0;
  let totalDue = 0;
  let cursor = parseDateKey(startDate(habit)) ?? now;
  // Never scan more than ~3 years.
  const floor = addDays(now, -1100);
  if (cursor < floor) cursor = floor;

  while (toDateKey(cursor) <= today) {
    const key = toDateKey(cursor);
    cursor = addDays(cursor, 1);

    if (!isDueOn(habit, key, index)) continue;

    const status = byDate?.get(key)?.status;

    if (key === today && !status) break;

    totalDue += 1;

    if (isSuccess(status)) {
      totalDone += 1;
      if (current) {
        current.end = key;
        current.length += 1;
      } else {
        current = { end: key, endedBy: 'ongoing', length: 1, start: key };
      }
    } else if (current) {
      current.endedBy = status === 'slipped' ? 'slipped' : status === 'skipped' ? 'skipped' : 'missed';
      runs.push(current);
      current = null;
    } else if (status === 'slipped') {
      runs.push({ end: key, endedBy: 'slipped', length: 0, start: key });
    }
  }

  if (current) runs.push(current);

  return {
    best: runs.reduce((max, run) => Math.max(max, run.length), 0),
    current: current?.length ?? 0,
    runs,
    totalDone,
    totalDue,
  };
}

/** For quit habits: whole days since the last slip (or since starting). */
export function daysClean(habit: Habit, index: CompletionIndex, now = new Date()) {
  const today = toDateKey(now);
  let lastSlip: string | null = null;

  index.get(habit.id)?.forEach((completion, date) => {
    if (completion.status === 'slipped' && date <= today && (!lastSlip || date > lastSlip)) lastSlip = date;
  });

  return Math.max(0, daysBetween(lastSlip ?? startDate(habit), today));
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

export type Badge = { days: number; icon: IconName; title: string };

export const streakBadges: Badge[] = [
  { days: 3, icon: 'local-fire-department', title: 'Spark' },
  { days: 7, icon: 'whatshot', title: 'One week' },
  { days: 14, icon: 'bolt', title: 'Two weeks' },
  { days: 21, icon: 'psychology', title: 'Habit formed' },
  { days: 30, icon: 'star', title: 'One month' },
  { days: 60, icon: 'military-tech', title: 'Two months' },
  { days: 100, icon: 'workspace-premium', title: 'Century' },
  { days: 180, icon: 'diamond', title: 'Half a year' },
  { days: 365, icon: 'emoji-events', title: 'One year' },
];

export function earnedBadges(best: number) {
  return streakBadges.filter((badge) => best >= badge.days);
}

export function nextBadge(current: number) {
  return streakBadges.find((badge) => badge.days > current) ?? null;
}

/** The badge reached exactly at this streak length, if any (used to celebrate). */
export function badgeAt(streak: number) {
  return streakBadges.find((badge) => badge.days === streak) ?? null;
}

/** Calendar weeks (Mon–Sun, fully in the past) where every scheduled day was done. */
export function perfectWeeks(habit: Habit, index: CompletionIndex, now = new Date()) {
  if (habit.kind === 'quit') return 0;

  const byDate = index.get(habit.id);
  const start = parseDateKey(startDate(habit)) ?? now;
  let count = 0;
  // Start on the first Monday on or after the day the habit began.
  let monday = start;
  while (monday.getDay() !== 1) monday = addDays(monday, 1);

  while (addDays(monday, 6) < now) {
    let due = 0;
    let done = 0;

    for (let offset = 0; offset < 7; offset += 1) {
      const key = toDateKey(addDays(monday, offset));
      if (!isDueOn(habit, key, index)) continue;
      due += 1;
      if (isSuccess(byDate?.get(key)?.status)) done += 1;
    }

    if (due > 0 && due === done) count += 1;
    monday = addDays(monday, 7);
  }

  return count;
}

// ---------------------------------------------------------------------------
// Stats for Insights
// ---------------------------------------------------------------------------

export type DaySummary = { counted: number; dateKey: string; done: number; rate: number | null };

/** Share of scheduled build habits completed per day (today counts only checked-in items). */
export function dailyRates(habits: Habit[], index: CompletionIndex, days: number, now = new Date()): DaySummary[] {
  const today = toDateKey(now);
  const builds = habits.filter((habit) => habit.kind === 'build');
  const result: DaySummary[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dateKey = toDateKey(addDays(now, -offset));
    let counted = 0;
    let done = 0;

    for (const habit of builds) {
      if (!isDueOn(habit, dateKey, index)) continue;
      const status = index.get(habit.id)?.get(dateKey)?.status;
      if (dateKey === today && !status) continue;
      counted += 1;
      if (isSuccess(status)) done += 1;
    }

    result.push({ counted, dateKey, done, rate: counted ? done / counted : null });
  }

  return result;
}

export function repeatLabel(habit: Pick<Habit, 'days_of_week' | 'interval_days' | 'kind' | 'repeat_type'>) {
  if (habit.kind === 'quit') return 'Every day';

  switch (habit.repeat_type) {
    case 'weekly': {
      const days = weekOrder.filter((day) => (habit.days_of_week ?? []).includes(day));
      if (days.length === 7) return 'Every day';
      if (days.join() === 'Mon,Tue,Wed,Thu,Fri') return 'Weekdays';
      if (days.join() === 'Sat,Sun') return 'Weekends';
      return days.length ? days.join(' · ') : 'No days picked';
    }
    case 'interval':
      return `Every ${habit.interval_days ?? 1} days`;
    default:
      return 'Every day';
  }
}

export const statusMeta: Record<ItemStatus, { icon: IconName; label: string }> = {
  done: { icon: 'check-circle', label: 'Done' },
  late: { icon: 'schedule', label: 'Done late' },
  missed: { icon: 'cancel', label: 'Missed' },
  now: { icon: 'play-circle-filled', label: 'Now' },
  overdue: { icon: 'error-outline', label: 'Not ticked yet' },
  skipped: { icon: 'remove-circle-outline', label: 'Skipped' },
  slipped: { icon: 'restart-alt', label: 'Slipped' },
  upcoming: { icon: 'radio-button-unchecked', label: 'Upcoming' },
};
