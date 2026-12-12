import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressRing } from '@/components/ui/progress-ring';
import { Banner, Card, ChipGroup, IconButton, LoadingState, SegmentedControl } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { isSameLocalDay } from '@/lib/date';
import { supabase } from '@/lib/supabase';

type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

type TimerTaskRow = {
  completed_pomodoros: number;
  estimated_pomodoros: number | null;
  id: string;
  subject: string;
  subject_id: string | null;
  title: string;
};

type TimerSubjectRow = {
  color: string;
  id: string;
  name: string;
};

const STORAGE_KEY = 'studypulse.completedFocusSessions';
const SESSIONS_PER_CYCLE = 4;
const NO_SELECTION = '__none__';
const modeShortLabels: Record<TimerMode, string> = { focus: 'Focus', longBreak: 'Long', shortBreak: 'Short' };

export default function TimerScreen() {
  const { session } = useAuth();
  const { colors, timerPreferences } = usePreferences();
  const params = useLocalSearchParams<{ subjectId?: string; taskId?: string }>();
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
  const [tasks, setTasks] = useState<TimerTaskRow[]>([]);
  const [subjects, setSubjects] = useState<TimerSubjectRow[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [isLoadingSelections, setIsLoadingSelections] = useState(true);
  const [isSavingSession, setIsSavingSession] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [sessionMessage, setSessionMessage] = useState('');

  const isRunning = endsAt !== null;
  const activeMode = timerModes[mode];
  const totalSeconds = activeMode.minutes * 60;
  const progress = totalSeconds ? 1 - secondsRemaining / totalSeconds : 0;
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null;
  const selectedSubject = subjects.find((subject) => subject.id === selectedSubjectId) ?? null;
  const cyclePosition = completedSessions % SESSIONS_PER_CYCLE;
  const nextBreakMode: TimerMode = (completedSessions + 1) % SESSIONS_PER_CYCLE === 0 ? 'longBreak' : 'shortBreak';
  const nextLabel =
    mode === 'focus'
      ? `${timerModes[nextBreakMode].label} · ${timerModes[nextBreakMode].minutes} min`
      : `Focus · ${timerModes.focus.minutes} min`;
  const ringColor = mode === 'focus' ? colors.primary : colors.accent;
  const displayTime = `${Math.floor(secondsRemaining / 60)}:${String(secondsRemaining % 60).padStart(2, '0')}`;

  const loadSelections = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) {
        setIsLoadingSelections(false);
        setSelectionError('Log in to load tasks and subjects.');
        return;
      }

      if (!options?.silent) {
        setIsLoadingSelections(true);
      }

      setSelectionError('');
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const [tasksResult, subjectsResult, sessionsResult] = await Promise.all([
        supabase
          .from('tasks')
          .select('id,title,subject,subject_id,completed_pomodoros,estimated_pomodoros')
          .eq('user_id', userId)
          .neq('status', 'complete')
          .order('due_date', { ascending: true }),
        supabase.from('subjects').select('id,name,color').eq('user_id', userId).order('name', { ascending: true }),
        supabase
          .from('focus_sessions')
          .select('duration_minutes,started_at')
          .eq('user_id', userId)
          .eq('completed', true)
          .eq('session_type', 'focus')
          .gte('started_at', startOfDay.toISOString()),
      ]);

      setIsLoadingSelections(false);

      if (tasksResult.error || subjectsResult.error) {
        setSelectionError(tasksResult.error?.message ?? subjectsResult.error?.message ?? 'Could not load options.');
        return;
      }

      const loadedTasks = (tasksResult.data ?? []) as TimerTaskRow[];
      const loadedSubjects = (subjectsResult.data ?? []) as TimerSubjectRow[];

      setTasks(loadedTasks);
      setSubjects(loadedSubjects);
      setSelectedTaskId((id) => (id && loadedTasks.some((task) => task.id === id) ? id : null));
      setSelectedSubjectId((id) => (id && loadedSubjects.some((subject) => subject.id === id) ? id : null));
      setTodayMinutes(
        (sessionsResult.data ?? [])
          .filter((row) => isSameLocalDay(new Date(row.started_at as string), new Date()))
          .reduce((sum, row) => sum + (row.duration_minutes as number), 0),
      );
    },
    [userId],
  );

  useFocusRefresh(loadSelections);

  // Pre-select a task or subject when opened from the Tasks or Subject screens.
  useEffect(() => {
    if (isRunning || isLoadingSelections || (!params.taskId && !params.subjectId)) {
      return;
    }

    const task = tasks.find((item) => item.id === params.taskId);

    // Only clear the params once applied: a task created moments ago may still be loading.
    if (task) {
      setSelectedTaskId(task.id);
      setSelectedSubjectId(task.subject_id ?? null);
      router.setParams({ subjectId: undefined, taskId: undefined });
    } else if (params.subjectId && subjects.some((subject) => subject.id === params.subjectId)) {
      setSelectedTaskId(null);
      setSelectedSubjectId(params.subjectId);
      router.setParams({ subjectId: undefined, taskId: undefined });
    }
  }, [isLoadingSelections, isRunning, params.subjectId, params.taskId, subjects, tasks]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((savedValue) => {
      if (savedValue) {
        setCompletedSessions(Number(savedValue) || 0);
      }
    });
  }, []);

  // When durations change in Settings, update an idle timer.
  useEffect(() => {
    if (!isRunning && !startedAt) {
      setSecondsRemaining(timerModes[mode].minutes * 60);
    }
  }, [isRunning, mode, startedAt, timerModes]);

  // Tick from the wall clock so the countdown stays correct after the app was in the background.
  useEffect(() => {
    if (endsAt === null) {
      return;
    }

    const tick = () => setSecondsRemaining(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const interval = setInterval(tick, 250);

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
        subject_id: selectedSubjectId ?? selectedTask?.subject_id ?? null,
        task_id: selectedTaskId,
        user_id: userId,
      });

      if (error) {
        setSessionError(error.message);
      } else {
        setTodayMinutes((minutes) => minutes + focusMinutes);
        setSessionMessage(`Nice work! ${focusMinutes} minutes saved${selectedTask ? ` to "${selectedTask.title}"` : ''}.`);

        if (selectedTask) {
          const nextCompleted = (selectedTask.completed_pomodoros ?? 0) + 1;
          const { error: taskError } = await supabase
            .from('tasks')
            .update({ completed_pomodoros: nextCompleted })
            .eq('id', selectedTask.id)
            .eq('user_id', userId);

          if (taskError) {
            setSessionError(taskError.message);
          } else {
            setTasks((current) =>
              current.map((task) => (task.id === selectedTask.id ? { ...task, completed_pomodoros: nextCompleted } : task)),
            );
          }
        }
      }
    } else {
      setSessionError('Log in to save completed focus sessions.');
    }

    setCompletedSessions(newCount);
    await AsyncStorage.setItem(STORAGE_KEY, String(newCount));
    switchMode(newCount % SESSIONS_PER_CYCLE === 0 ? 'longBreak' : 'shortBreak');
    setIsSavingSession(false);
  }, [completedSessions, selectedSubjectId, selectedTask, selectedTaskId, startedAt, switchMode, timerModes, userId]);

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
    if (isRunning && secondsRemaining === 0 && !isSavingSession) {
      completeCurrentMode();
    }
  }, [completeCurrentMode, isRunning, isSavingSession, secondsRemaining]);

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

      <Card style={styles.timerCard}>
        <ProgressRing color={ringColor} progress={progress} size={260} strokeWidth={14} trackColor={colors.elevated}>
          <Text style={[styles.modeLabel, { color: ringColor }]}>{activeMode.label.toUpperCase()}</Text>
          <Text style={[styles.time, { color: colors.text }]}>{displayTime}</Text>
          <Text style={[styles.status, { color: colors.muted }]}>{statusText}</Text>
        </ProgressRing>

        <Text numberOfLines={1} style={[styles.target, { color: colors.text }]}>
          {selectedTask?.title ?? selectedSubject?.name ?? 'Free focus'}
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
              { backgroundColor: ringColor },
              pressed && styles.pressed,
              isSavingSession && styles.disabled,
            ]}>
            <MaterialIcons color={colors.onPrimary} name={isRunning ? 'pause' : 'play-arrow'} size={40} />
          </Pressable>
          <IconButton accessibilityLabel="Skip to next" icon="skip-next" onPress={skipMode} size={52} />
        </View>

        <View style={styles.cycle}>
          {Array.from({ length: SESSIONS_PER_CYCLE }, (_, index) => (
            <View
              key={index}
              style={[
                styles.cycleDot,
                { backgroundColor: index < cyclePosition ? colors.primary : colors.elevated },
              ]}
            />
          ))}
          <Text style={[styles.cycleText, { color: colors.muted }]}>
            {cyclePosition}/{SESSIONS_PER_CYCLE} until long break
          </Text>
        </View>
      </Card>

      {sessionError ? <Banner message={sessionError} /> : null}
      {sessionMessage ? <Banner message={sessionMessage} tone="success" /> : null}

      <Card style={[styles.targetCard, isRunning && styles.locked]}>
        <View style={styles.targetHeader}>
          <Text style={[styles.targetTitle, { color: colors.text }]}>What are you working on?</Text>
          {isRunning ? <MaterialIcons color={colors.muted} name="lock-outline" size={18} /> : null}
        </View>

        {selectionError ? <Banner message={selectionError} /> : null}

        {isLoadingSelections ? (
          <LoadingState text="Loading tasks…" />
        ) : (
          <View pointerEvents={isRunning ? 'none' : 'auto'}>
            <ChipGroup
              label="Task"
              onSelect={(value) => {
                const task = tasks.find((item) => item.id === value) ?? null;
                setSelectedTaskId(task?.id ?? null);

                if (task?.subject_id) {
                  setSelectedSubjectId(task.subject_id);
                }
              }}
              options={[
                { label: 'No task', value: NO_SELECTION },
                ...tasks.map((task) => ({
                  label: `${task.title} · ${task.completed_pomodoros ?? 0}/${task.estimated_pomodoros || 1}`,
                  value: task.id,
                })),
              ]}
              scrollable
              selected={selectedTaskId ?? NO_SELECTION}
            />
            <ChipGroup
              label="Subject"
              onSelect={(value) => setSelectedSubjectId(value === NO_SELECTION ? null : value)}
              options={[
                { label: 'No subject', value: NO_SELECTION },
                ...subjects.map((subject) => ({ dotColor: subject.color, label: subject.name, value: subject.id })),
              ]}
              scrollable
              selected={selectedSubjectId ?? NO_SELECTION}
            />
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
