import { useEffect, useMemo } from 'react';

import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useWater } from '@/contexts/water-context';
import { toDateKey } from '@/lib/date';
import { buildDay, streakInfo } from '@/lib/habits';
import { pushTodaySnapshot, syncWidgetConfig } from '@/lib/widgets';

/** Keeps the home-screen widgets in step with the app. Renders nothing. */
export function WidgetSync() {
  const { colors, dailyScreenLimitMinutes, waterGoalMl } = usePreferences();
  const { habits, index, isLoading } = useHabits();
  const { totalMl } = useWater();

  useEffect(() => {
    syncWidgetConfig(dailyScreenLimitMinutes, colors.primary);
  }, [colors.primary, dailyScreenLimitMinutes]);

  const snapshot = useMemo(() => {
    const date = toDateKey(new Date());
    const builds = buildDay(
      habits.filter((habit) => habit.is_active && habit.kind === 'build'),
      index,
      date,
    );
    const done = builds.filter((item) => item.status === 'done' || item.status === 'late').length;
    const bestStreak = habits
      .filter((habit) => habit.is_active)
      .reduce((best, habit) => Math.max(best, streakInfo(habit, index).current), 0);
    return { bestStreak, date, done, total: builds.length, waterGoal: waterGoalMl, waterMl: totalMl };
  }, [habits, index, totalMl, waterGoalMl]);

  useEffect(() => {
    if (!isLoading) pushTodaySnapshot(snapshot);
  }, [isLoading, snapshot]);

  return null;
}
