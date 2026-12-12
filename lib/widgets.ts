import { UsageStats } from '@/modules/usage-stats';

/** Home-screen widgets (Android only). Every call is a no-op where the native module is missing. */

export function syncWidgetConfig(dailyLimitMinutes: number, accent: string) {
  try {
    UsageStats?.setWidgetConfig(Math.round(dailyLimitMinutes), accent);
  } catch {
    // Widgets are optional.
  }
}

export type TodaySnapshot = {
  bestStreak: number;
  date: string;
  done: number;
  total: number;
  waterGoal: number;
  waterMl: number;
};

let lastSnapshot = '';

export function pushTodaySnapshot(snapshot: TodaySnapshot) {
  const json = JSON.stringify(snapshot);
  if (json === lastSnapshot) return;
  lastSnapshot = json;
  try {
    UsageStats?.setTodaySnapshot(json);
  } catch {
    // Widgets are optional.
  }
}

export function refreshWidgets() {
  try {
    UsageStats?.refreshWidgets();
  } catch {
    // Widgets are optional.
  }
}
