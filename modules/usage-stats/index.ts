import { requireOptionalNativeModule } from 'expo';

export type AppCategory = 'audio' | 'game' | 'image' | 'maps' | 'news' | 'other' | 'productivity' | 'social' | 'video';

export type NativeAppUsage = {
  category: AppCategory;
  label: string;
  minutes: number;
  packageName: string;
};

type UsageStatsNativeModule = {
  getUsageAsync(startMs: number, endMs: number): Promise<NativeAppUsage[]>;
  hasPermission(): boolean;
  hasStepCounter(): boolean;
  openUsageAccessSettings(): void;
  /** Steps since the phone booted, or -1 when unavailable. Reads once and stops listening. */
  readStepCounterAsync(): Promise<number>;
  refreshWidgets(): void;
  setTodaySnapshot(json: string): void;
  setWidgetConfig(dailyLimitMinutes: number, accent: string): void;
};

/** Null in Expo Go, on iOS and on web: the module only exists in an Android development or release build. */
export const UsageStats = requireOptionalNativeModule<UsageStatsNativeModule>('UsageStats');
