import { WaterContainer } from '@/contexts/preferences-context';
import { addDays, toDateKey } from '@/lib/date';
import { supabase } from '@/lib/supabase';

export type WaterLog = {
  container: WaterContainer;
  id: string;
  log_date: string;
  logged_at: string;
  ml: number;
};

const columns = 'id,log_date,logged_at,ml,container';

/** Water logged over the last `days` days (today included), oldest first. */
export async function fetchWater(userId: string, days = 1) {
  const { data, error } = await supabase
    .from('water_logs')
    .select(columns)
    .eq('user_id', userId)
    .gte('log_date', toDateKey(addDays(new Date(), -(days - 1))))
    .order('logged_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as WaterLog[];
}

export async function addWater(userId: string, ml: number, container: WaterContainer) {
  const now = new Date();
  const { data, error } = await supabase
    .from('water_logs')
    .insert({ container, log_date: toDateKey(now), logged_at: now.toISOString(), ml, user_id: userId })
    .select(columns)
    .single();

  if (error) throw error;
  return data as WaterLog;
}

export async function deleteWater(userId: string, id: string) {
  const { error } = await supabase.from('water_logs').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export function formatLitres(ml: number) {
  return ml >= 1000 ? `${(ml / 1000).toFixed(ml % 1000 === 0 ? 0 : 1)} L` : `${ml} ml`;
}
