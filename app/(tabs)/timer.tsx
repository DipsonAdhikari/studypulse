import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressRing } from '@/components/ui/progress-ring';
import { FeatureCard } from '@/components/ui/feature';
import { Banner, ChipGroup, IconButton, LoadingState, SegmentedControl } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { featureColors, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { isSameLocalDay } from '@/lib/date';
import { habitColor } from '@/lib/habits';
import { supabase } from '@/lib/supabase';

type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

const STORAGE_KEY = 'studypulse.completedFocusSessions';
const SESSIONS_PER_CYCLE = 4;
const NO_SELECTION = '__none__';
const modeShortLabels: Record<TimerMode, string> = { focus: 'Focus', longBreak: 'Long', shortBreak: 'Short' };

export default function TimerScreen() {
  const { session } = useAuth();
  const { colors, resolvedColorScheme, timerPreferences } = usePreferences();
  const params = useLocalSearchParams<{ habitId?: string }>();
  const { habits } = useHabits();
  const focusHabits = useMemo(() => habits.filter((habit) => habit.kind === 'build' && habit.is_active), [habits]);
  const userId = session?.user.id;

  const timerModes = useMemo<Record<TimerMode, { label: string; minutes: number }>>(
    () => ({
      focus: { label: 'Focus', minutes: timerPreferences.focusMinutes },
      longBreak: { label: 'Long break', minutes: timerPreferences.longBreakMinutes },
      shortBreak: { label: 'Short break', minutes: timerPreferences.shortBreakMinutes },
    }),
    [timerPreferences],
  );

  const [mode, setMode] = useState<TimerMode>('focus');
  const [secondsRemaining, setSecondsRemaining] = useState(timerPreferences.focusMinutes * 60);
  /** Wall-clock time (ms) when the running countdown hits zero; null while paused. */
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [todayMinutes, setTodayMinutes] = useState(0);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [isLoadingSelections, setIsLoadingSelections] = useState(true);
  const [isSavingSession, setIsSavingSession] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [sessionMessage, setSessionMessage] = useState('');

  const isRunning = endsAt !== null;
  const activeMode = timerModes[mode];
  const totalSeconds = activeMode.minutes * 60;
  const progress = totalSeconds ? 1 - secondsRemaining / totalSeconds : 0;
  const selectedHabit = focusHabits.find((habit) => habit.id === selectedHabitId) ?? null;
  const cyclePosition = completedSessions % SESSIONS_PER_CYCLE;
  const nextBreakMode: TimerMode = (completedSessions + 1) % SESSIONS_PER_CYCLE === 0 ? 'longBreak' : 'shortBreak';
  const nextLabel =
    mode === 'focus'
      ? `${timerModes[nextBreakMode].label} · ${timerModes[nextBreakMode].minutes} min`
      : `Focus · ${timerModes.focus.minutes} min`;
  // Focus follows the chosen theme; breaks are a calm blue.
  const ringGradient = mode === 'focus' ? colors.gradient : ([featureColors.water.main, featureColors.water.deep] as const);
  const ringColor = mode === 'focus' ? colors.primary : featureColors.water.main;
  const displayTime = `${Math.floor(secondsRemaining / 60)}:${String(secondsRemaining % 60).padStart(2, '0')}`;

  const loadSelections = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) {
        setIsLoadingSelections(false);
        setSelectionError('Log in to save focus sessions.');
        return;
      }

      if (!options?.silent) {
        setIsLoadingSelections(true);
      }

      setSelectionError('');
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const sessionsResult = await supabase
        .from('focus_sessions')
        .select('duration_minutes,started_at')
        .eq('user_id', userId)
        .eq('completed', true)
        .eq('session_type', 'focus')
        .gte('started_at', startOfDay.toISOString());

      setIsLoadingSelections(false);

      if (sessionsResult.error) {
        setSelectionError(sessionsResult.error.message);
        return;
      }

      setTodayMinutes(
        (sessionsResult.data ?? [])
          .filter((row) => isSameLocalDay(new Date(row.started_at as string), new Date()))
          .reduce((sum, row) => sum + (row.duration_minutes as number), 0),
      );
    },
    [userId],
  );

  useFocusRefresh(loadSelections);

  // Pre-select a habit when opened from its detail page ("Start a focus session").
  // The selection is applied during render; the URL param is cleared afterwards in an effect.
  const paramKey = params.habitId ?? '';
  const [appliedParamKey, setAppliedParamKey] = useState('');

  if (!paramKey && appliedParamKey) {
    setAppliedParamKey('');
  }

  if (paramKey && paramKey !== appliedParamKey && !isRunning && focusHabits.some((habit) => habit.id === paramKey)) {
    setSelectedHabitId(paramKey);
    setAppliedParamKey(paramKey);
  }

  useEffect(() => {
    if (paramKey && paramKey === appliedParamKey) {
      router.setParams({ habitId: undefined });
    }
  }, [appliedParamKey, paramKey]);

  // When durations change in Settings, update an idle timer.
  const [syncedTimerModes, setSyncedTimerModes] = useState(timerModes);

  if (syncedTimerModes !== timerModes) {
    setSyncedTimerModes(timerModes);

    if (!isRunning && !startedAt) {
      setSecondsRemaining(timerModes[mode].minutes * 60);
    }
  }

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((savedValue) => {
      if (savedValue) {
        setCompletedSessions(Number(savedValue) || 0);
      }
    });
  }, []);

  // Tick from the wall clock so the countdown stays correct after the app was in the background.
  // When it reaches zero, the tick itself finishes the session (via a ref to the latest handler).
  const completeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (endsAt === null) {
      return;
    }

    let interval: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsRemaining(remaining);

      if (remaining === 0) {
        clearInterval(interval);
        completeRef.current();
      }
    };

    interval = setInterval(tick, 250);
    tick();

    return () => clearInterval(interval);
  }, [endsAt]);

  const switchMode = useCallback(
    (nextMode: TimerMode) => {
      setEndsAt(null);
      setStartedAt(null);
      setMode(nextMode);
      setSecondsRemaining(timerModes[nextMode].minutes * 60);
    },
    [timerModes],
  );

  const saveCompletedFocusSession = useCallback(async () => {
    const newCount = completedSessions + 1;
    const focusMinutes = timerModes.focus.minutes;

    setIsSavingSession(true);
    setSessionError('');
    setSessionMessage('');

    if (userId) {
      const { error } = await supabase.from('focus_sessions').insert({
        completed: true,
        duration_minutes: focusMinutes,
        ended_at: new Date().toISOString(),
        session_type: 'focus',
        started_at: startedAt ?? new Date(Date.now() - focusMinutes * 60_000).toISOString(),
        routine_id: selectedHabitId,
        user_id: userId,
      });

      if (error) {
        setSessionError(error.message);
      } else {
        setTodayMinutes((minutes) => minutes + focusMinutes);
        setSessionMessage(`Nice work! ${focusMinutes} minutes saved${selectedHabit ? ` to "${selectedHabit.title}"` : ''}.`);
      }
    } else {
      setSessionError('Log in to save completed focus sessions.');
    }

    setCompletedSessions(newCount);
    await AsyncStorage.setItem(STORAGE_KEY, String(newCount));
    switchMode(newCount % SESSIONS_PER_CYCLE === 0 ? 'longBreak' : 'shortBreak');
    setIsSavingSession(false);
  }, [completedSessions, selectedHabit, selectedHabitId, startedAt, switchMode, timerModes, userId]);

  const completeCurrentMode = useCallback(async () => {
    setEndsAt(null);

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }

    if (mode === 'focus') {
      await saveCompletedFocusSession();
    } else {
      setSessionMessage('Break is over. Ready for the next focus block?');
      switchMode('focus');
    }
  }, [mode, saveCompletedFocusSession, switchMode]);

  useEffect(() => {
    completeRef.current = completeCurrentMode;
  }, [completeCurrentMode]);

  function toggleTimer() {
    if (isSavingSession) {
      return;
    }

    if (isRunning) {
      setEndsAt(null);
      return;
    }

    setSessionMessage('');

    if (!startedAt) {
      setStartedAt(new Date().toISOString());
    }

    setEndsAt(Date.now() + secondsRemaining * 1000);
  }

  function resetTimer() {
    setEndsAt(null);
    setStartedAt(null);
    setSecondsRemaining(totalSeconds);
  }

  function skipMode() {
    setSessionMessage('');
    switchMode(mode === 'focus' ? nextBreakMode : 'focus');
  }

  const statusText = isSavingSession
    ? 'Saving…'
    : isRunning
      ? mode === 'focus'
        ? 'Stay with it'
        : 'Breathe & stretch'
      : startedAt
        ? 'Paused'
        : 'Ready';

  return (
    <Screen>
      <ScreenHeader subtitle={`${todayMinutes} min focused today`} title="Focus" />

      <SegmentedControl
        onChange={(value) => !isRunning && switchMode(value)}
        options={(Object.keys(timerModes) as TimerMode[]).map((item) => ({
          label: `${modeShortLabels[item]} ${timerModes[item].minutes}m`,
          value: item,
        }))}
        value={mode}
      />

      <FeatureCard feature="slate" style={styles.timerCard}>
        <ProgressRing
          color={ringColor}
          gradient={ringGradient}
          progress={progress}
          size={250}
          strokeWidth={16}
          trackColor={resolvedColorScheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.85)'}>
          <Text style={[styles.modeLabel, { color: ringColor }]}>{activeMode.label.toUpperCase()}</Text>
          <Text style={[styles.time, { color: colors.text }]}>{displayTime}</Text>
          <Text style={[styles.status, { color: colors.muted }]}>{statusText}</Text>
        </ProgressRing>

        <Text numberOfLines={1} style={[styles.target, { color: colors.text }]}>
          {selectedHabit?.title ?? 'Free focus'}
        </Text>
        <Text style={[styles.nextText, { color: colors.muted }]}>Up next: {nextLabel}</Text>

        <View style={styles.controls}>
          <IconButton accessibilityLabel="Reset timer" icon="replay" onPress={resetTimer} size={52} />
          <Pressable
            accessibilityLabel={isRunning ? 'Pause' : 'Start'}
            accessibilityRole="button"
            disabled={isSavingSession}
            onPress={toggleTimer}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.pressed,
              isSavingSession && styles.disabled,
            ]}>
            <LinearGradient colors={ringGradient} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
            <MaterialIcons color="#FFFFFF" name={isRunning ? 'pause' : 'play-arrow'} size={40} />
          </Pressable>
          <IconButton accessibilityLabel="Skip to next" icon="skip-next" onPress={skipMode} size={52} />
        </View>

        <View style={styles.cycle}>
          {Array.from({ length: SESSIONS_PER_CYCLE }, (_, index) => (
            <View
              key={index}
              style={[
                styles.cycleDot,
                { backgroundColor: index < cyclePosition ? ringColor : colors.card },
              ]}
            />
          ))}
          <Text style={[styles.cycleText, { color: colors.muted }]}>
            {cyclePosition}/{SESSIONS_PER_CYCLE} until long break
          </Text>
        </View>
      </FeatureCard>

      {sessionError ? <Banner message={sessionError} /> : null}
      {sessionMessage ? <Banner message={sessionMessage} tone="success" /> : null}

      <FeatureCard align="stretch" feature="slate" style={[styles.targetCard, isRunning && styles.locked]}>
        <View style={styles.targetHeader}>
          <Text style={[styles.targetTitle, { color: colors.text }]}>What are you working on?</Text>
          {isRunning ? <MaterialIcons color={colors.muted} name="lock-outline" size={18} /> : null}
        </View>

        {selectionError ? <Banner message={selectionError} /> : null}

        {isLoadingSelections ? (
          <LoadingState text="Loading…" />
        ) : (
          <View pointerEvents={isRunning ? 'none' : 'auto'}>
            <ChipGroup
              label="Habit"
              onSelect={(value) => setSelectedHabitId(value === NO_SELECTION ? null : value)}
              options={[
                { label: 'Free focus', value: NO_SELECTION },
                ...focusHabits.map((habit) => ({ dotColor: habitColor(habit), label: habit.title, value: habit.id })),
              ]}
              scrollable
              selected={selectedHabitId ?? NO_SELECTION}
            />
          </View>
        )}
      </FeatureCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
  timerCard: {
    alignItems: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    paddingVertical: spacing.xxl,
  },
  modeLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  time: {
    fontSize: 60,
    fontVariant: ['tabular-nums'],
    fontWeight: '300',
    letterSpacing: -1,
  },
  status: {
    fontSize: 14,
    fontWeight: '500',
  },
  target: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: spacing.xl,
    maxWidth: '90%',
  },
  nextText: {
    fontSize: 13,
    marginTop: 4,
  },
  controls: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xxl,
    marginTop: spacing.xl,
  },
  playButton: {
    alignItems: 'center',
    borderRadius: 40,
    overflow: 'hidden',
    elevation: 4,
    height: 80,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    width: 80,
  },
  cycle: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.xl,
  },
  cycleDot: {
    borderRadius: radius.pill,
    height: 8,
    width: 22,
  },
  cycleText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 6,
  },
  targetCard: {
    paddingBottom: 0,
  },
  locked: {
    opacity: 0.6,
  },
  targetHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  targetTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
});
