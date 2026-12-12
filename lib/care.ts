import type { IconName } from '@/components/ui/primitives';
import { parseDateKey, toDateKey } from '@/lib/date';
import { supabase } from '@/lib/supabase';

/** Recurring self-care routines: nails, hair, shower, cleaning and anything the user adds. */

export type CareRoutine = {
  created_at: string;
  done_count: number;
  icon: string;
  id: string;
  interval_days: number;
  last_done_at: string | null;
  previous_done_at: string | null;
  sort_order: number;
  title: string;
};

export type CareInput = { icon: string; interval_days: number; title: string };

const columns = 'id,title,icon,interval_days,last_done_at,previous_done_at,done_count,sort_order,created_at';

export const defaultRoutines: CareInput[] = [
  { icon: 'shower', interval_days: 1, title: 'Take a shower' },
  { icon: 'back-hand', interval_days: 7, title: 'Trim nails' },
  { icon: 'cleaning-services', interval_days: 7, title: 'Clean room' },
  { icon: 'content-cut', interval_days: 30, title: 'Haircut' },
];

export const suggestedRoutines: CareInput[] = [
  ...defaultRoutines,
  { icon: 'bed', interval_days: 14, title: 'Change bedsheets' },
  { icon: 'local-laundry-service', interval_days: 7, title: 'Do laundry' },
  { icon: 'local-florist', interval_days: 3, title: 'Water plants' },
  { icon: 'spa', interval_days: 1, title: 'Skincare' },
  { icon: 'local-car-wash', interval_days: 30, title: 'Wash the bike or car' },
];

export const careIcons: IconName[] = [
  'shower',
  'back-hand',
  'content-cut',
  'cleaning-services',
  'bathtub',
  'spa',
  'face-retouching-natural',
  'brush',
  'soap',
  'bed',
  'local-laundry-service',
  'dry-cleaning',
  'iron',
  'checkroom',
  'kitchen',
  'delete-outline',
  'local-florist',
  'pets',
  'local-car-wash',
  'shopping-cart',
  'medication',
  'fitness-center',
  'self-improvement',
  'event-repeat',
];

export const repeatChoices = [
  { days: 1, label: 'Daily' },
  { days: 2, label: 'Every 2 days' },
  { days: 3, label: 'Every 3 days' },
  { days: 7, label: 'Weekly' },
  { days: 14, label: 'Every 2 weeks' },
  { days: 30, label: 'Monthly' },
  { days: 90, label: 'Every 3 months' },
];

export function repeatText(days: number) {
  return repeatChoices.find((choice) => choice.days === days)?.label ?? `Every ${days} days`;
}

function dayDiff(fromIso: string, now = new Date()) {
  const from = parseDateKey(toDateKey(new Date(fromIso))) ?? new Date(fromIso);
  const to = parseDateKey(toDateKey(now)) ?? now;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

export type CareStatus = { doneToday: boolean; dueIn: number; label: string; tone: 'done' | 'due' | 'later' | 'overdue' };

export function careStatus(routine: CareRoutine, now = new Date()): CareStatus {
  if (!routine.last_done_at) return { doneToday: false, dueIn: 0, label: 'Not done yet', tone: 'due' };
  const since = dayDiff(routine.last_done_at, now);
  const dueIn = routine.interval_days - since;
  if (since === 0) return { doneToday: true, dueIn, label: 'Done today', tone: 'done' };
  if (dueIn > 1) return { doneToday: false, dueIn, label: `In ${dueIn} days`, tone: 'later' };
  if (dueIn === 1) return { doneToday: false, dueIn, label: 'Due tomorrow', tone: 'later' };
  if (dueIn === 0) return { doneToday: false, dueIn, label: 'Due today', tone: 'due' };
  return { doneToday: false, dueIn, label: `${-dueIn} day${dueIn === -1 ? '' : 's'} overdue`, tone: 'overdue' };
}

/** Most urgent first; things already done today go last. */
export function sortByDue(list: CareRoutine[]) {
  return [...list].sort((a, b) => {
    const sa = careStatus(a);
    const sb = careStatus(b);
    if (sa.doneToday !== sb.doneToday) return sa.doneToday ? 1 : -1;
    return sa.dueIn - sb.dueIn || a.sort_order - b.sort_order;
  });
}

export async function fetchCare(userId: string) {
  const { data, error } = await supabase
    .from('care_routines')
    .select(columns)
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CareRoutine[];
}

export async function addCare(userId: string, inputs: CareInput[], startOrder = 0) {
  const { data, error } = await supabase
    .from('care_routines')
    .insert(inputs.map((input, i) => ({ ...input, sort_order: startOrder + i, user_id: userId })))
    .select(columns);
  if (error) throw error;
  return (data ?? []) as CareRoutine[];
}

export async function updateCare(userId: string, id: string, patch: Partial<Omit<CareRoutine, 'created_at' | 'id'>>) {
  const { error } = await supabase.from('care_routines').update(patch).eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function deleteCare(userId: string, id: string) {
  const { error } = await supabase.from('care_routines').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}
