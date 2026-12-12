import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { readStoredPreferences } from '@/contexts/preferences-context';
import { toDateKey } from '@/lib/date';
import {
  canReadDeviceUsage,
  hasUsagePermission,
  notifyLimitBreaches,
  overLimits,
  readDeviceUsage,
  upsertScreenTime,
} from '@/lib/screen-time';
import { supabase } from '@/lib/supabase';

export const SCREEN_TIME_TASK = 'routinely-screen-time-check';

/**
 * Runs every ~15 minutes in the background (Android decides the exact timing):
 * reads today's usage, warns about apps over their limit and saves the numbers.
 * Must be defined at module scope, so this file is imported from the root layout.
 */
if (Platform.OS === 'android') {
  TaskManager.defineTask(SCREEN_TIME_TASK, async () => {
    try {
      if (!canReadDeviceUsage() || !hasUsagePermission()) {
        return BackgroundTask.BackgroundTaskResult.Success;
      }

      const [rows, preferences] = await Promise.all([readDeviceUsage(), readStoredPreferences()]);
      await notifyLimitBreaches(
        overLimits(rows, preferences.appLimits, preferences.dailyScreenLimitMinutes),
        toDateKey(new Date()),
      );

      const { data } = await supabase.auth.getSession();
      if (data.session) {
        await upsertScreenTime(data.session.user.id, rows);
      }

      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/** Starts the background check once usage access is granted. Safe to call repeatedly. */
export async function registerScreenTimeTask() {
  if (Platform.OS !== 'android' || !canReadDeviceUsage() || !hasUsagePermission()) return;

  const registered = await TaskManager.isTaskRegisteredAsync(SCREEN_TIME_TASK);
  if (!registered) {
    await BackgroundTask.registerTaskAsync(SCREEN_TIME_TASK, { minimumInterval: 15 });
  }
}
