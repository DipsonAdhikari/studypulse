import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { addDays, toDateKey } from '@/lib/date';
import { Completion, Habit, indexCompletions, isDueOn, toMinutes, weekOrder } from '@/lib/habits';

const CHANNEL_ID = 'reminders';
const supported = Platform.OS !== 'web';

/** Show reminders as banners even while the app is open. Call once at startup. */
export function configureNotifications() {
  if (!supported) return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      importance: Notifications.AndroidImportance.HIGH,
      name: 'Habit reminders',
      vibrationPattern: [0, 200, 120, 200],
    }).catch(() => undefined);
  }
}

export async function ensureNotificationPermission() {
  if (!supported) return false;

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function notifyNow(title: string, body: string) {
  if (!supported) return;

  await Notifications.scheduleNotificationAsync({
    content: { body, title },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
  });
}

function parts(time: string) {
  const minutes = toMinutes(time) ?? 0;
  return { hour: Math.floor(minutes / 60), minute: minutes % 60 };
}

/** JS weekday label → Expo weekday (1 = Sunday … 7 = Saturday). */
const expoWeekday = (label: string) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(label) + 1;

function reminderText(habit: Habit) {
  return habit.kind === 'quit'
    ? { body: 'Stay strong today. Tap to tick that you stayed clean.', title: `Day by day: ${habit.title}` }
    : { body: habit.description || 'Tap to tick it off when you are done.', title: `Time for: ${habit.title}` };
}

/**
 * Replaces every scheduled reminder with a fresh set built from the current habits.
 * Daily and weekly habits repeat on their own; "every N days" habits get their next due date.
 */
export async function syncReminders({
  completions,
  eveningCheckIn,
  eveningCheckInTime,
  habits,
  remindersEnabled,
  sleep,
}: {
  completions: Completion[];
  /** Bedtime nudge 30 min before bed, and a good-morning note at wake time. */
  sleep?: { bedtime: string; enabled: boolean; wakeTime: string };
  eveningCheckIn: boolean;
  eveningCheckInTime: string;
  habits: Habit[];
  remindersEnabled: boolean;
}) {
  if (!supported) return;

  await Notifications.cancelAllScheduledNotificationsAsync();

  if (!remindersEnabled) return;

  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;

  const channel = Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {};
  const jobs: Promise<string>[] = [];
  const index = indexCompletions(completions);

  for (const habit of habits) {
    if (!habit.is_active || !habit.reminder || !habit.start_time) continue;

    const { hour, minute } = parts(habit.start_time);
    const content = { ...reminderText(habit), data: { habitId: habit.id } };

    if (habit.kind === 'quit' || habit.repeat_type === 'daily') {
      jobs.push(
        Notifications.scheduleNotificationAsync({
          content,
          trigger: { ...channel, hour, minute, type: Notifications.SchedulableTriggerInputTypes.DAILY },
        }),
      );
    } else if (habit.repeat_type === 'weekly') {
      for (const day of weekOrder.filter((label) => (habit.days_of_week ?? []).includes(label))) {
        jobs.push(
          Notifications.scheduleNotificationAsync({
            content,
            trigger: { ...channel, hour, minute, type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: expoWeekday(day) },
          }),
        );
      }
    } else {
      // Every N days: find the next due day within the coming weeks.
      const now = new Date();

      for (let offset = 0; offset < 60; offset += 1) {
        const date = addDays(now, offset);
        date.setHours(hour, minute, 0, 0);

        if (date <= now || !isDueOn(habit, toDateKey(date), index)) continue;
        if (index.get(habit.id)?.has(toDateKey(date))) continue;

        jobs.push(
          Notifications.scheduleNotificationAsync({
            content,
            trigger: { ...channel, date, type: Notifications.SchedulableTriggerInputTypes.DATE },
          }),
        );
        break;
      }
    }
  }

  if (eveningCheckIn && habits.some((habit) => habit.is_active)) {
    const { hour, minute } = parts(eveningCheckInTime);
    jobs.push(
      Notifications.scheduleNotificationAsync({
        content: { body: 'Take 30 seconds to tick off today’s habits.', title: 'How did today go?' },
        trigger: { ...channel, hour, minute, type: Notifications.SchedulableTriggerInputTypes.DAILY },
      }),
    );
  }

  if (sleep?.enabled) {
    const bed = parts(sleep.bedtime);
    const windDown = (bed.hour * 60 + bed.minute - 30 + 1440) % 1440;
    jobs.push(
      Notifications.scheduleNotificationAsync({
        content: { body: `Bedtime at ${sleep.bedtime}. Screens down, lights low.`, title: 'Time to wind down 🌙' },
        trigger: { ...channel, hour: Math.floor(windDown / 60), minute: windDown % 60, type: Notifications.SchedulableTriggerInputTypes.DAILY },
      }),
    );
    const wake = parts(sleep.wakeTime);
    jobs.push(
      Notifications.scheduleNotificationAsync({
        content: { body: 'Tap “I’m awake” in Routinely to log your sleep.', title: 'Good morning ☀️' },
        trigger: { ...channel, hour: wake.hour, minute: wake.minute, type: Notifications.SchedulableTriggerInputTypes.DAILY },
      }),
    );
  }

  await Promise.allSettled(jobs);
}
