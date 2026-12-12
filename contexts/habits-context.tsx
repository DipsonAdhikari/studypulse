import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import * as api from '@/lib/habits-api';
import {
  Badge,
  badgeAt,
  CheckInStatus,
  Completion,
  CompletionIndex,
  Habit,
  HabitInput,
  indexCompletions,
  streakInfo,
} from '@/lib/habits';
import { syncReminders } from '@/lib/reminders';

export type Celebration = { badge: Badge; habit: Habit; streak: number };

type HabitsContextValue = {
  celebration: Celebration | null;
  checkIn: (habit: Habit, dateKey: string, status: CheckInStatus | null) => Promise<void>;
  completions: Completion[];
  deleteHabit: (id: string) => Promise<void>;
  dismissCelebration: () => void;
  error: string;
  habits: Habit[];
  index: CompletionIndex;
  isLoading: boolean;
  refresh: (options?: { silent?: boolean }) => Promise<void>;
  saveHabit: (input: HabitInput, id?: string) => Promise<Habit>;
};

const HabitsContext = createContext<HabitsContextValue | undefined>(undefined);

export function HabitsProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const { bedtime, eveningCheckIn, eveningCheckInTime, remindersEnabled, sleepReminders, wakeTime } = usePreferences();
  const userId = session?.user.id;

  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const loadedFor = useRef<string | null>(null);

  const refresh = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!userId) {
        setHabits([]);
        setCompletions([]);
        setIsLoading(false);
        return;
      }

      if (!options?.silent) setIsLoading(true);
      setError('');

      try {
        const [nextHabits, nextCompletions] = await Promise.all([api.fetchHabits(userId), api.fetchCompletions(userId)]);
        setHabits(nextHabits);
        setCompletions(nextCompletions);
        loadedFor.current = userId;
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load your habits.');
      } finally {
        setIsLoading(false);
      }
    },
    [userId],
  );

  // Load when the signed-in user changes.
  useEffect(() => {
    if (loadedFor.current !== (userId ?? null)) {
      refresh();
    }
  }, [refresh, userId]);

  // Keep phone reminders in step with habits and settings.
  useEffect(() => {
    if (!userId || isLoading) return;
    syncReminders({
      completions,
      eveningCheckIn,
      eveningCheckInTime,
      habits,
      remindersEnabled,
      sleep: { bedtime, enabled: sleepReminders, wakeTime },
    }).catch(() => undefined);
    // Completions only matter for "every N days" habits, so resync when their count changes.
  }, [bedtime, completions.length, eveningCheckIn, eveningCheckInTime, habits, isLoading, remindersEnabled, sleepReminders, userId, wakeTime]); // eslint-disable-line react-hooks/exhaustive-deps

  const index = useMemo(() => indexCompletions(completions), [completions]);

  const value = useMemo<HabitsContextValue>(() => {
    async function checkIn(habit: Habit, dateKey: string, status: CheckInStatus | null) {
      if (!userId) return;

      const previous = completions;
      const others = completions.filter((item) => !(item.routine_id === habit.id && item.completion_date === dateKey));

      try {
        if (status === null) {
          setCompletions(others);
          await api.clearCheckIn(userId, habit.id, dateKey);
          return;
        }

        const optimistic: Completion = {
          completion_date: dateKey,
          created_at: new Date().toISOString(),
          id: `temp-${habit.id}-${dateKey}`,
          note: null,
          routine_id: habit.id,
          status,
        };
        const next = [...others, optimistic];
        setCompletions(next);

        if (status === 'done' || status === 'late') {
          const { current } = streakInfo(habit, indexCompletions(next));
          const badge = badgeAt(current);
          if (badge) setCelebration({ badge, habit, streak: current });
        }

        const saved = await api.saveCheckIn(userId, habit.id, dateKey, status);
        setCompletions((list) => list.map((item) => (item.id === optimistic.id ? saved : item)));
      } catch (saveError) {
        setCompletions(previous);
        throw saveError;
      }
    }

    async function saveHabit(input: HabitInput, id?: string) {
      if (!userId) throw new Error('Not signed in.');
      const saved = await api.saveHabit(userId, input, id);
      setHabits((list) => [...list.filter((item) => item.id !== saved.id), saved]);
      return saved;
    }

    async function deleteHabit(id: string) {
      if (!userId) return;
      await api.deleteHabit(userId, id);
      setHabits((list) => list.filter((item) => item.id !== id));
      setCompletions((list) => list.filter((item) => item.routine_id !== id));
    }

    return {
      celebration,
      checkIn,
      completions,
      deleteHabit,
      dismissCelebration: () => setCelebration(null),
      error,
      habits,
      index,
      isLoading,
      refresh,
      saveHabit,
    };
  }, [celebration, completions, error, habits, index, isLoading, refresh, userId]);

  return <HabitsContext.Provider value={value}>{children}</HabitsContext.Provider>;
}

export function useHabits() {
  const context = useContext(HabitsContext);
  if (!context) throw new Error('useHabits must be used within a HabitsProvider');
  return context;
}
