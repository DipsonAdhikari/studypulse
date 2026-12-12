import { addDays, toDateKey } from '@/lib/date';
import { CheckInStatus, Completion, completionColumns, Habit, habitColumns, HabitInput } from '@/lib/habits';
import { supabase } from '@/lib/supabase';

/** Check-in history loaded with the habits: long enough for streaks, badges and yearly calendars. */
export const HISTORY_DAYS = 400;

function normalizeHabit(row: Habit): Habit {
  return {
    ...row,
    kind: row.kind ?? 'build',
    reminder: row.reminder ?? true,
    repeat_type: row.repeat_type === 'weekly' || row.repeat_type === 'interval' ? row.repeat_type : 'daily',
    sort_order: row.sort_order ?? 0,
  };
}

export async function fetchHabits(userId: string) {
  const { data, error } = await supabase.from('routines').select(habitColumns).eq('user_id', userId);

  if (error) throw error;
  return ((data ?? []) as Habit[]).map(normalizeHabit);
}

export async function fetchCompletions(userId: string, days = HISTORY_DAYS) {
  const { data, error } = await supabase
    .from('routine_completions')
    .select(completionColumns)
    .eq('user_id', userId)
    .gte('completion_date', toDateKey(addDays(new Date(), -days)));

  if (error) throw error;
  return ((data ?? []) as Completion[]).map((row) => ({ ...row, status: row.status ?? 'done' }));
}

export async function saveCheckIn(userId: string, habitId: string, dateKey: string, status: CheckInStatus) {
  const { data, error } = await supabase
    .from('routine_completions')
    .upsert(
      { completed: status === 'done' || status === 'late', completion_date: dateKey, routine_id: habitId, status, user_id: userId },
      { onConflict: 'routine_id,completion_date' },
    )
    .select(completionColumns)
    .single();

  if (error) throw error;
  return data as Completion;
}

export async function clearCheckIn(userId: string, habitId: string, dateKey: string) {
  const { error } = await supabase
    .from('routine_completions')
    .delete()
    .eq('user_id', userId)
    .eq('routine_id', habitId)
    .eq('completion_date', dateKey);

  if (error) throw error;
}

export async function saveHabit(userId: string, input: HabitInput, id?: string) {
  const payload = { ...input, category: 'other', updated_at: new Date().toISOString(), user_id: userId };
  const query = id
    ? supabase.from('routines').update(payload).eq('id', id).eq('user_id', userId)
    : supabase.from('routines').insert(payload);
  const { data, error } = await query.select(habitColumns).single();

  if (error) throw error;
  return normalizeHabit(data as Habit);
}

export async function deleteHabit(userId: string, id: string) {
  const { error } = await supabase.from('routines').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function fetchFocusMinutes(userId: string, days: number) {
  const since = addDays(new Date(), -(days - 1));
  since.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from('focus_sessions')
    .select('duration_minutes,started_at')
    .eq('user_id', userId)
    .eq('completed', true)
    .eq('session_type', 'focus')
    .gte('started_at', since.toISOString());

  if (error) throw error;

  const byDay = new Map<string, number>();
  for (const row of data ?? []) {
    const key = toDateKey(new Date(row.started_at as string));
    byDay.set(key, (byDay.get(key) ?? 0) + Number(row.duration_minutes ?? 0));
  }
  return byDay;
}

// ---------------------------------------------------------------------------
// Run log
// ---------------------------------------------------------------------------

export type RunLog = {
  distance_km: number;
  duration_min: number;
  id: string;
  log_date: string;
  ended_at?: string | null;
  note: string | null;
  routine_id: string | null;
  started_at?: string | null;
  /** From the phone's step counter, when the jog was tracked with start/stop. */
  steps?: number | null;
};

export async function fetchRuns(userId: string, days = HISTORY_DAYS) {
  const { data, error } = await supabase
    .from('run_logs')
    .select('id,routine_id,log_date,distance_km,duration_min,note,started_at,ended_at,steps')
    .eq('user_id', userId)
    .gte('log_date', toDateKey(addDays(new Date(), -days)))
    .order('log_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return ((data ?? []) as RunLog[]).map((row) => ({
    ...row,
    distance_km: Number(row.distance_km),
    duration_min: Number(row.duration_min),
  }));
}

export async function saveRun(userId: string, run: Omit<RunLog, 'id'>) {
  const { error } = await supabase.from('run_logs').insert({ ...run, user_id: userId });
  if (error) throw error;
}

export async function deleteRun(userId: string, id: string) {
  const { error } = await supabase.from('run_logs').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

/** "5:42 /km" */
export function formatPace(distanceKm: number, durationMin: number) {
  if (distanceKm <= 0) return '–';
  const pace = durationMin / distanceKm;
  const minutes = Math.floor(pace);
  const seconds = Math.round((pace - minutes) * 60);
  return `${seconds === 60 ? minutes + 1 : minutes}:${String(seconds === 60 ? 0 : seconds).padStart(2, '0')} /km`;
}

// ---------------------------------------------------------------------------
// Sleep log
// ---------------------------------------------------------------------------

export type SleepLog = { bed_at: string; id: string; log_date: string; quality: number | null; wake_at: string };

export function sleepMinutes(log: Pick<SleepLog, 'bed_at' | 'wake_at'>) {
  return Math.round((new Date(log.wake_at).getTime() - new Date(log.bed_at).getTime()) / 60_000);
}

export async function fetchSleep(userId: string, days = 60) {
  const { data, error } = await supabase
    .from('sleep_logs')
    .select('id,log_date,bed_at,wake_at,quality')
    .eq('user_id', userId)
    .gte('log_date', toDateKey(addDays(new Date(), -days)))
    .order('log_date', { ascending: false });

  if (error) throw error;
  return (data ?? []) as SleepLog[];
}

/** Saves the night that ended on `logDate` (the morning you woke up). */
export async function saveSleep(userId: string, log: Omit<SleepLog, 'id'>) {
  const { error } = await supabase
    .from('sleep_logs')
    .upsert({ ...log, user_id: userId }, { onConflict: 'user_id,log_date' });
  if (error) throw error;
}

export async function deleteSleep(userId: string, id: string) {
  const { error } = await supabase.from('sleep_logs').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}
