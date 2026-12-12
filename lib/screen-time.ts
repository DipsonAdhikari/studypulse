import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { AppCategory, UsageStats } from '@/modules/usage-stats';
import { addDays, toDateKey } from '@/lib/date';
import { notifyNow } from '@/lib/reminders';
import { supabase } from '@/lib/supabase';

export type ScreenTimeEntry = {
  app_key: string;
  app_label: string;
  entry_date: string;
  minutes: number;
  source: 'device' | 'manual';
};

/** Apps people usually want to watch, with a sensible daily limit for each. */
export const watchedApps = [
  { color: '#FF0033', key: 'com.google.android.youtube', label: 'YouTube', limit: 60 },
  { color: '#E50914', key: 'com.netflix.mediaclient', label: 'Netflix', limit: 60 },
  { color: '#D62976', key: 'com.instagram.android', label: 'Instagram', limit: 30 },
  { color: '#1877F2', key: 'com.facebook.katana', label: 'Facebook', limit: 30 },
  { color: '#111111', key: 'com.zhiliaoapp.musically', label: 'TikTok', limit: 30 },
  { color: '#25D366', key: 'com.whatsapp', label: 'WhatsApp', limit: 45 },
  { color: '#0084FF', key: 'com.facebook.orca', label: 'Messenger', limit: 30 },
] as const;

export const TOTAL_KEY = 'total';

export function watchedApp(key: string) {
  return watchedApps.find((app) => app.key === key);
}

/** True when this build can read usage from Android (a dev or release build, not Expo Go). */
export function canReadDeviceUsage() {
  return Platform.OS === 'android' && UsageStats !== null;
}

export function hasUsagePermission() {
  try {
    return UsageStats?.hasPermission() ?? false;
  } catch {
    return false;
  }
}

export function openUsageSettings() {
  UsageStats?.openUsageAccessSettings();
}

/** Reads today's usage straight from the device (no network). */
export async function readDeviceUsage(date = new Date()): Promise<ScreenTimeEntry[]> {
  if (!UsageStats) {
    throw new Error('Screen time needs the installed Android build of the app.');
  }

  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = addDays(start, 1);
  const apps = await UsageStats.getUsageAsync(start.getTime(), end.getTime());
  const entryDate = toDateKey(start);
  const total = apps.reduce((sum, app) => sum + app.minutes, 0);
  const rows: ScreenTimeEntry[] = [
    { app_key: TOTAL_KEY, app_label: 'All apps', entry_date: entryDate, minutes: total, source: 'device' },
    ...apps.slice(0, 25).map((app) => ({
      app_key: app.packageName,
      app_label: watchedApp(app.packageName)?.label ?? app.label,
      entry_date: entryDate,
      minutes: app.minutes,
      source: 'device' as const,
    })),
  ];

  return rows;
}

/** Reads today's usage from the device and stores it in the account. Returns the stored rows. */
export async function syncDeviceUsage(userId: string, date = new Date()) {
  const rows = await readDeviceUsage(date);
  await upsertScreenTime(userId, rows);
  return rows;
}

export type LimitBreach = { key: string; label: string; limit: number; minutes: number };

/** Apps (and the daily total) that are over their limits. */
export function overLimits(rows: ScreenTimeEntry[], appLimits: Record<string, number>, dailyLimit: number): LimitBreach[] {
  const breaches: LimitBreach[] = [];

  for (const row of rows) {
    const limit = row.app_key === TOTAL_KEY ? dailyLimit : appLimits[row.app_key];
    if (limit && row.minutes > limit) {
      breaches.push({ key: row.app_key, label: row.app_label, limit, minutes: row.minutes });
    }
  }

  return breaches;
}

/** Sends one notification per app per day when it goes over its limit. */
export async function notifyLimitBreaches(breaches: LimitBreach[], dateKey: string) {
  if (breaches.length === 0) return;

  const storageKey = `screen.notified.${dateKey}`;
  const already = new Set<string>(JSON.parse((await AsyncStorage.getItem(storageKey)) ?? '[]'));
  const fresh = breaches.filter((breach) => !already.has(breach.key));

  for (const breach of fresh) {
    already.add(breach.key);
    await notifyNow(
      breach.key === TOTAL_KEY ? 'Phone time limit reached' : `${breach.label} limit reached`,
      breach.key === TOTAL_KEY
        ? `${breach.minutes} min on your phone today (limit ${breach.limit}). Time for a break.`
        : `${breach.minutes} min on ${breach.label} today (limit ${breach.limit}). Close it and do something you planned.`,
    );
  }

  if (fresh.length) {
    await AsyncStorage.setItem(storageKey, JSON.stringify([...already]));
  }
}

export async function upsertScreenTime(userId: string, rows: ScreenTimeEntry[]) {
  if (rows.length === 0) {
    return;
  }

  const { error } = await supabase.from('screen_time_entries').upsert(
    rows.map((row) => ({ ...row, updated_at: new Date().toISOString(), user_id: userId })),
    { onConflict: 'user_id,entry_date,app_key' },
  );

  if (error) {
    throw error;
  }
}

export async function fetchScreenTime(userId: string, days: number) {
  const since = toDateKey(addDays(new Date(), -(days - 1)));
  const { data, error } = await supabase
    .from('screen_time_entries')
    .select('app_key,app_label,entry_date,minutes,source')
    .eq('user_id', userId)
    .gte('entry_date', since);

  if (error) {
    throw error;
  }

  return (data ?? []) as ScreenTimeEntry[];
}

/** Total minutes for a day: the stored total, or the sum of apps when only apps were entered. */
export function dayTotal(entries: ScreenTimeEntry[], dateKey: string) {
  const day = entries.filter((entry) => entry.entry_date === dateKey);

  if (day.length === 0) {
    return null;
  }

  const total = day.find((entry) => entry.app_key === TOTAL_KEY);
  return total ? total.minutes : day.reduce((sum, entry) => sum + entry.minutes, 0);
}

export type ScreenVerdict = { level: 'good' | 'high' | 'ok'; message: string };

export function screenVerdict(minutes: number | null, limit: number): ScreenVerdict | null {
  if (minutes === null) {
    return null;
  }

  if (minutes > limit * 1.25) {
    return { level: 'high', message: `That's a lot of phone today: ${Math.round(minutes - limit)} min over your limit.` };
  }

  if (minutes > limit) {
    return { level: 'high', message: 'A little over your daily limit. Put the phone in another room for an hour.' };
  }

  if (minutes > limit * 0.75) {
    return { level: 'ok', message: 'Close to your limit. Keep the rest of the day intentional.' };
  }

  return { level: 'good', message: 'Healthy phone use today. Nice.' };
}

// ---------------------------------------------------------------------------
// Trends: today so far compared with the same time on earlier days
// ---------------------------------------------------------------------------

export type AppUsageItem = { category: AppCategory; key: string; label: string; minutes: number };

/** Popular apps that don't declare a Play Store category. */
const knownCategories: Record<string, AppCategory> = {
  'com.google.android.youtube': 'video',
  'com.netflix.mediaclient': 'video',
  'com.zhiliaoapp.musically': 'video',
  'com.ss.android.ugc.trill': 'video',
  'com.amazon.avod.thirdpartyclient': 'video',
  'com.instagram.android': 'social',
  'com.facebook.katana': 'social',
  'com.facebook.lite': 'social',
  'com.facebook.orca': 'social',
  'com.whatsapp': 'social',
  'com.snapchat.android': 'social',
  'com.twitter.android': 'social',
  'com.reddit.frontpage': 'social',
  'org.telegram.messenger': 'social',
  'com.discord': 'social',
  'com.viber.voip': 'social',
  'com.spotify.music': 'audio',
  'com.google.android.apps.youtube.music': 'audio',
};

export function categoryOf(item: Pick<AppUsageItem, 'category' | 'key'>): AppCategory {
  return knownCategories[item.key] ?? item.category ?? 'other';
}

export async function readUsageWindow(start: Date, end: Date): Promise<AppUsageItem[]> {
  if (!UsageStats || !hasUsagePermission()) return [];
  const apps = await UsageStats.getUsageAsync(start.getTime(), end.getTime());
  return apps.map((app) => {
    const item = { category: app.category ?? 'other', key: app.packageName, label: watchedApp(app.packageName)?.label ?? app.label, minutes: app.minutes };
    return { ...item, category: categoryOf(item) };
  });
}

export type UsageTrend = { icon: 'trending-down' | 'trending-flat' | 'trending-up'; text: string; weight: number };

export type UsageReport = {
  today: AppUsageItem[];
  todayTotal: number;
  trends: UsageTrend[];
  /** Same-time totals for the previous 7 days (null where the phone has no data). */
  week: (number | null)[];
  weekAverage: number | null;
  yesterday: number | null;
};

/** What each category is called in a sentence: "You've spent 30 min more on games than yesterday." */
const categoryNouns: Partial<Record<AppCategory, string>> = {
  audio: 'music',
  game: 'games',
  news: 'news',
  social: 'social media',
  video: 'videos',
};

const appVerb: Partial<Record<AppCategory, string>> = {
  audio: 'listened to',
  game: 'played',
  social: 'scrolled',
  video: 'watched',
};

const sum = (items: AppUsageItem[]) => items.reduce((total, item) => total + item.minutes, 0);
const byCategory = (items: AppUsageItem[], category: AppCategory) => sum(items.filter((item) => item.category === category));
const byApp = (items: AppUsageItem[], key: string) => items.find((item) => item.key === key)?.minutes ?? 0;

function amount(minutes: number) {
  const value = Math.abs(Math.round(minutes));
  return value >= 60 ? `${Math.floor(value / 60)}h ${value % 60}m` : `${value} min`;
}

/**
 * Reads today and the same time window on each of the previous 7 days, then writes plain-language
 * comparisons ("You've played 30 min more games than by this time yesterday").
 */
export async function usageReport(now = new Date()): Promise<UsageReport> {
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const elapsed = now.getTime() - startToday.getTime();

  const windows = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(startToday, -i);
    return readUsageWindow(start, new Date(start.getTime() + elapsed));
  });
  const [today, ...previous] = await Promise.all(windows);
  const days = previous.map((items) => (items.length ? items : null));
  const withData = days.filter((items): items is AppUsageItem[] => items !== null);
  const yesterday = days[0];
  const average = (pick: (items: AppUsageItem[]) => number) =>
    withData.length ? withData.reduce((total, items) => total + pick(items), 0) / withData.length : null;

  const trends: UsageTrend[] = [];
  const todayTotal = sum(today);

  if (yesterday) {
    const diff = todayTotal - sum(yesterday);
    trends.push(
      Math.abs(diff) < 10
        ? { icon: 'trending-flat', text: 'About the same phone time as by this time yesterday.', weight: 1 }
        : {
            icon: diff > 0 ? 'trending-up' : 'trending-down',
            text: `You've been on your phone ${amount(diff)} ${diff > 0 ? 'more' : 'less'} than by this time yesterday.`,
            weight: 100 + Math.abs(diff),
          },
    );

    for (const [category, noun] of Object.entries(categoryNouns) as [AppCategory, string][]) {
      const current = byCategory(today, category);
      const before = byCategory(yesterday, category);
      const diff = current - before;
      if (Math.abs(diff) < 10 || Math.max(current, before) < 15) continue;
      trends.push({
        icon: diff > 0 ? 'trending-up' : 'trending-down',
        text: `You've spent ${amount(diff)} ${diff > 0 ? 'more' : 'less'} on ${noun} than yesterday.`,
        weight: 50 + Math.abs(diff),
      });
    }
  }

  if (withData.length >= 2) {
    const trackable = (item: AppUsageItem) => item.category in categoryNouns || !!watchedApp(item.key);
    for (const app of today.filter((item) => item.minutes >= 10 && trackable(item)).slice(0, 4)) {
      const avg = average((items) => byApp(items, app.key));
      if (avg === null || avg < 5) continue;
      const pct = Math.round(((app.minutes - avg) / avg) * 100);
      if (Math.abs(pct) < 10) continue;
      const verb = appVerb[app.category] ?? 'used';
      trends.push({
        icon: pct > 0 ? 'trending-up' : 'trending-down',
        text: `You ${verb} ${app.label} ${Math.abs(pct)}% ${pct > 0 ? 'more' : 'less'} than your daily average this week.`,
        weight: 30 + Math.abs(pct) / 4,
      });
    }
  }

  if (trends.length === 0 && today.length > 0) {
    trends.push({
      icon: 'trending-flat',
      text: withData.length ? 'Your phone use looks steady compared with recent days.' : 'Trends appear after a day or two of usage history.',
      weight: 0,
    });
  }

  return {
    today,
    todayTotal,
    trends: trends.sort((a, b) => b.weight - a.weight).slice(0, 5),
    week: days.map((items) => (items ? sum(items) : null)),
    weekAverage: average(sum),
    yesterday: yesterday ? sum(yesterday) : null,
  };
}
