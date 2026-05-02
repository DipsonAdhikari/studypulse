import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { supabase } from '@/lib/supabase';

type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

type TimerTaskRow = {
  id: string;
  title: string;
  subject: string;
  subject_id: string | null;
  completed_pomodoros: number;
  status: string;
};

type TimerSubjectRow = {
  id: string;
  name: string;
  color: string;
};

type FocusSessionPayload = {
  user_id: string;
  task_id: string | null;
  subject_id: string | null;
  duration_minutes: number;
  session_type: 'focus';
  started_at: string;
  ended_at: string;
  completed: boolean;
};

const STORAGE_KEY = 'studypulse.completedFocusSessions';

export default function TimerScreen() {
  const { session } = useAuth();
  const { colors, timerPreferences } = usePreferences();
  const userId = session?.user.id;
  const timerModes = useMemo<Record<TimerMode, { label: string; minutes: number; seconds: number }>>(
    () => ({
      focus: {
        label: 'Focus',
        minutes: timerPreferences.focusMinutes,
        seconds: timerPreferences.focusMinutes * 60,
      },
      shortBreak: {
        label: 'Short break',
        minutes: timerPreferences.shortBreakMinutes,
        seconds: timerPreferences.shortBreakMinutes * 60,
      },
      longBreak: {
        label: 'Long break',
        minutes: timerPreferences.longBreakMinutes,
        seconds: timerPreferences.longBreakMinutes * 60,
      },
    }),
    [timerPreferences],
  );
  const [mode, setMode] = useState<TimerMode>('focus');
  const [secondsRemaining, setSecondsRemaining] = useState(timerPreferences.focusMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [tasks, setTasks] = useState<TimerTaskRow[]>([]);
  const [subjects, setSubjects] = useState<TimerSubjectRow[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [isLoadingSelections, setIsLoadingSelections] = useState(true);
  const [isSavingSession, setIsSavingSession] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  const [sessionError, setSessionError] = useState('');

  const activeMode = timerModes[mode];
  const focusMinutes = timerModes.focus.minutes;
  const focusSeconds = timerModes.focus.seconds;
  const progress = 1 - secondsRemaining / activeMode.seconds;
  const nextBreak = (completedSessions + 1) % 4 === 0 ? '15 min long break' : '5 min short break';
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null;
  const selectedSubject = subjects.find((subject) => subject.id === selectedSubjectId) ?? null;

  const displayTime = useMemo(() => {
    const minutes = Math.floor(secondsRemaining / 60);
    const seconds = secondsRemaining % 60;

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [secondsRemaining]);

  const loadSelections = useCallback(async () => {
    if (!userId) {
      setIsLoadingSelections(false);
      setSelectionError('Log in to load tasks and subjects.');
      return;
    }

    setIsLoadingSelections(true);
    setSelectionError('');

    const [tasksResult, subjectsResult] = await Promise.all([
      supabase
        .from('tasks')
        .select('id,title,subject,subject_id,completed_pomodoros,status')
        .eq('user_id', userId)
        .neq('status', 'complete')
        .order('created_at', { ascending: false }),
      supabase
        .from('subjects')
        .select('id,name,color')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
    ]);

    if (tasksResult.error || subjectsResult.error) {
      setSelectionError(tasksResult.error?.message ?? subjectsResult.error?.message ?? 'Could not load options.');
      setIsLoadingSelections(false);
      return;
    }

    const loadedTasks = (tasksResult.data ?? []) as TimerTaskRow[];
    const loadedSubjects = (subjectsResult.data ?? []) as TimerSubjectRow[];

    setTasks(loadedTasks);
    setSubjects(loadedSubjects);
    setSelectedTaskId((currentId) =>
      currentId && loadedTasks.some((task) => task.id === currentId) ? currentId : null,
    );
    setSelectedSubjectId((currentId) =>
      currentId && loadedSubjects.some((subject) => subject.id === currentId) ? currentId : null,
    );
    setIsLoadingSelections(false);
  }, [userId]);

  useEffect(() => {
    let mounted = true;

    async function loadCompletedSessions() {
      const savedValue = await AsyncStorage.getItem(STORAGE_KEY);

      if (mounted && savedValue) {
        setCompletedSessions(Number(savedValue));
      }
    }

    loadCompletedSessions();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    loadSelections();
  }, [loadSelections]);

  useEffect(() => {
    if (!isRunning && !startedAt) {
      setSecondsRemaining(timerModes[mode].seconds);
    }
  }, [isRunning, mode, startedAt, timerModes]);

  const saveCompletedFocusSession = useCallback(async () => {
    const newCount = completedSessions + 1;
    const nextMode: TimerMode = newCount % 4 === 0 ? 'longBreak' : 'shortBreak';

    setIsSavingSession(true);
    setSessionError('');

    if (userId) {
      const sessionStartedAt =
        startedAt ?? new Date(Date.now() - focusSeconds * 1000).toISOString();
      const endedAt = new Date().toISOString();
      const subjectId = selectedSubjectId ?? selectedTask?.subject_id ?? null;
      const payload: FocusSessionPayload = {
        user_id: userId,
        task_id: selectedTaskId,
        subject_id: subjectId,
        duration_minutes: focusMinutes,
        session_type: 'focus',
        started_at: sessionStartedAt,
        ended_at: endedAt,
        completed: true,
      };

      const { error } = await supabase.from('focus_sessions').insert(payload);

      if (error) {
        setSessionError(error.message);
      } else if (selectedTask) {
        const nextCompletedPomodoros = selectedTask.completed_pomodoros + 1;
        const { error: taskError } = await supabase
          .from('tasks')
          .update({ completed_pomodoros: nextCompletedPomodoros })
          .eq('id', selectedTask.id)
          .eq('user_id', userId);

        if (taskError) {
          setSessionError(taskError.message);
        } else {
          setTasks((currentTasks) =>
            currentTasks.map((task) =>
              task.id === selectedTask.id
                ? { ...task, completed_pomodoros: nextCompletedPomodoros }
                : task,
            ),
          );
        }
      }
    } else {
      setSessionError('Log in to save completed focus sessions.');
    }

    setCompletedSessions(newCount);
    await AsyncStorage.setItem(STORAGE_KEY, String(newCount));
    setStartedAt(null);
    setMode(nextMode);
    setSecondsRemaining(timerModes[nextMode].seconds);
    setIsSavingSession(false);
  }, [
    completedSessions,
    selectedSubjectId,
    selectedTask,
    selectedTaskId,
    startedAt,
    focusMinutes,
    focusSeconds,
    timerModes,
    userId,
  ]);

  const completeCurrentMode = useCallback(async () => {
    setIsRunning(false);

    if (mode !== 'focus') {
      setStartedAt(null);
      setMode('focus');
      setSecondsRemaining(timerModes.focus.seconds);
      return;
    }

    await saveCompletedFocusSession();
  }, [mode, saveCompletedFocusSession, timerModes]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const interval = setInterval(() => {
      setSecondsRemaining((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning || secondsRemaining > 0 || isSavingSession) {
      return;
    }

    completeCurrentMode();
  }, [completeCurrentMode, isRunning, isSavingSession, secondsRemaining]);

  function selectMode(nextMode: TimerMode) {
    setIsRunning(false);
    setStartedAt(null);
    setMode(nextMode);
    setSecondsRemaining(timerModes[nextMode].seconds);
  }

  function selectTask(task: TimerTaskRow | null) {
    if (isRunning) {
      return;
    }

    setSelectedTaskId(task?.id ?? null);

    if (task?.subject_id) {
      setSelectedSubjectId(task.subject_id);
    }
  }

  function resetTimer() {
    setIsRunning(false);
    setStartedAt(null);
    setSecondsRemaining(activeMode.seconds);
  }

  function toggleTimer() {
    if (isSavingSession) {
      return;
    }

    if (!isRunning && mode === 'focus' && !startedAt) {
      setStartedAt(new Date().toISOString());
    }

    setIsRunning((value) => !value);
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Pomodoro</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>Focus in clear blocks, then recover before the next sprint.</Text>

        <View style={[styles.modeRow, { backgroundColor: colors.elevated }]}>
          {(Object.keys(timerModes) as TimerMode[]).map((item) => (
            <Pressable
              key={item}
              onPress={() => selectMode(item)}
              style={[
                styles.modeChip,
                { backgroundColor: colors.card, borderColor: colors.border },
                item === mode && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}>
              <Text style={[styles.modeText, { color: item === mode ? '#FFFFFF' : colors.text }]}>
                {timerModes[item].label}
              </Text>
              <Text style={[styles.modeMinutes, { color: item === mode ? '#FFFFFF' : colors.muted }]}>
                {timerModes[item].minutes} min
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.selectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.selectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Focus target</Text>
            <Pressable onPress={loadSelections} style={[styles.refreshButton, { backgroundColor: colors.elevated }]}>
              <MaterialIcons name="refresh" size={18} color={colors.primary} />
            </Pressable>
          </View>

          {selectionError ? (
            <View style={[styles.errorCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
              <MaterialIcons name="error-outline" size={20} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}>{selectionError}</Text>
            </View>
          ) : null}

          {isLoadingSelections ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.muted }]}>Loading tasks...</Text>
            </View>
          ) : (
            <>
              <Text style={[styles.selectorLabel, { color: colors.muted }]}>Task</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  <Pressable
                    onPress={() => selectTask(null)}
                    style={[
                      styles.selectionChip,
                      { backgroundColor: colors.elevated, borderColor: colors.border },
                      !selectedTaskId && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}>
                    <Text
                      style={[
                        styles.selectionChipText,
                        { color: !selectedTaskId ? '#FFFFFF' : colors.text },
                      ]}>
                      No task
                    </Text>
                  </Pressable>
                  {tasks.map((task) => (
                    <Pressable
                      key={task.id}
                      onPress={() => selectTask(task)}
                      style={[
                        styles.selectionChip,
                        { backgroundColor: colors.elevated, borderColor: colors.border },
                        selectedTaskId === task.id && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.selectionChipText,
                          { color: selectedTaskId === task.id ? '#FFFFFF' : colors.text },
                        ]}>
                        {task.title}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <Text style={[styles.selectorLabel, { color: colors.muted }]}>Subject</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  <Pressable
                    onPress={() => !isRunning && setSelectedSubjectId(null)}
                    style={[
                      styles.selectionChip,
                      { backgroundColor: colors.elevated, borderColor: colors.border },
                      !selectedSubjectId && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}>
                    <Text
                      style={[
                        styles.selectionChipText,
                        { color: !selectedSubjectId ? '#FFFFFF' : colors.text },
                      ]}>
                      No subject
                    </Text>
                  </Pressable>
                  {subjects.map((subject) => (
                    <Pressable
                      key={subject.id}
                      onPress={() => !isRunning && setSelectedSubjectId(subject.id)}
                      style={[
                        styles.selectionChip,
                        { backgroundColor: colors.elevated, borderColor: colors.border },
                        selectedSubjectId === subject.id && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}>
                      <View style={[styles.subjectDot, { backgroundColor: subject.color }]} />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.selectionChipText,
                          { color: selectedSubjectId === subject.id ? '#FFFFFF' : colors.text },
                        ]}>
                        {subject.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </>
          )}
        </View>

        <View style={[styles.timerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.statusRow}>
            <View style={[styles.statusPill, { backgroundColor: colors.elevated }]}>
              <MaterialIcons
                name={mode === 'focus' ? 'school' : 'local-cafe'}
                size={18}
                color={colors.primary}
              />
              <Text style={[styles.statusText, { color: colors.text }]}>{activeMode.label}</Text>
            </View>
            <Text style={[styles.nextText, { color: colors.muted }]}>Next: {mode === 'focus' ? nextBreak : '25 min focus'}</Text>
          </View>

          <View style={[styles.timerRing, { backgroundColor: colors.elevated }]}>
            <View style={[styles.progressArc, { backgroundColor: colors.primary, height: `${Math.max(progress * 100, 4)}%` }]} />
            <View style={[styles.timerFace, { backgroundColor: colors.card }]}>
              <Text style={[styles.timerText, { color: colors.text }]}>{displayTime}</Text>
              <Text style={[styles.timerLabel, { color: colors.muted }]}>
                {isSavingSession ? 'Saving session' : isRunning ? 'In progress' : 'Ready when you are'}
              </Text>
            </View>
          </View>

          {sessionError ? (
            <View style={[styles.errorCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
              <MaterialIcons name="error-outline" size={20} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}>{sessionError}</Text>
            </View>
          ) : null}

          <View style={styles.controls}>
            <Pressable onPress={resetTimer} style={[styles.secondaryButton, { backgroundColor: colors.elevated }]}>
              <MaterialIcons name="replay" size={22} color={colors.primary} />
              <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>Reset</Text>
            </Pressable>

            <Pressable
              disabled={isSavingSession}
              onPress={toggleTimer}
              style={[styles.primaryButton, { backgroundColor: isSavingSession ? colors.muted : colors.primary }]}>
              {isSavingSession ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <MaterialIcons
                    name={isRunning ? 'pause' : 'play-arrow'}
                    size={28}
                    color="#FFFFFF"
                  />
                  <Text style={styles.primaryButtonText}>{isRunning ? 'Pause' : 'Start'}</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        <View style={[styles.sessionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.sessionIcon, { backgroundColor: colors.warningSoft }]}>
            <MaterialIcons name="emoji-events" size={24} color="#F59E0B" />
          </View>
          <View style={styles.sessionCopy}>
            <Text style={[styles.sessionTitle, { color: colors.text }]}>{completedSessions} completed</Text>
            <Text style={[styles.sessionMeta, { color: colors.muted }]}>
              {selectedTask
                ? `${selectedTask.completed_pomodoros} saved for ${selectedTask.title}`
                : 'Focus sessions saved on this device and in Supabase'}
            </Text>
          </View>
        </View>

        <View style={[styles.rhythmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Pomodoro rhythm</Text>
          <View style={styles.rhythmRow}>
            <Text style={[styles.rhythmLabel, { color: colors.muted }]}>Selected task</Text>
            <Text style={[styles.rhythmValue, { color: colors.text }]}>{selectedTask?.title ?? 'None'}</Text>
          </View>
          <View style={styles.rhythmRow}>
            <Text style={[styles.rhythmLabel, { color: colors.muted }]}>Selected subject</Text>
            <Text style={[styles.rhythmValue, { color: colors.text }]}>{selectedSubject?.name ?? selectedTask?.subject ?? 'None'}</Text>
          </View>
          <View style={styles.rhythmRow}>
            <Text style={[styles.rhythmLabel, { color: colors.muted }]}>Every 4th focus</Text>
            <Text style={[styles.rhythmValue, { color: colors.text }]}>15 min break</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    padding: 20,
    paddingBottom: 100,
  },
  title: {
    color: '#0F172A',
    fontSize: 32,
    fontWeight: '800',
  },
  subtitle: {
    color: '#64748B',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
  },
  modeRow: {
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6,
    marginTop: 22,
    padding: 5,
  },
  modeChip: {
    alignItems: 'center',
    borderRadius: 7,
    flex: 1,
    minHeight: 58,
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  activeModeChip: {
    backgroundColor: '#FFFFFF',
  },
  modeText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  modeMinutes: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
    textAlign: 'center',
  },
  activeModeText: {
    color: '#2563EB',
  },
  selectionCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 18,
    padding: 16,
  },
  selectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  refreshButton: {
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  selectorLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 8,
    marginTop: 14,
    textTransform: 'uppercase',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 4,
  },
  selectionChip: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    maxWidth: 220,
    minHeight: 38,
    paddingHorizontal: 12,
  },
  selectionChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  selectionChipText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '800',
  },
  selectionChipTextActive: {
    color: '#FFFFFF',
  },
  subjectDot: {
    borderColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    height: 12,
    width: 12,
  },
  loadingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '700',
  },
  errorCard: {
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    padding: 12,
  },
  errorText: {
    color: '#B91C1C',
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  timerCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 18,
    padding: 18,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statusPill: {
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusText: {
    color: '#1D4ED8',
    fontSize: 13,
    fontWeight: '800',
  },
  nextText: {
    color: '#64748B',
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    paddingLeft: 10,
    textAlign: 'right',
  },
  timerRing: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#DBEAFE',
    borderRadius: 118,
    height: 236,
    justifyContent: 'center',
    marginVertical: 28,
    overflow: 'hidden',
    width: 236,
  },
  progressArc: {
    backgroundColor: '#2563EB',
    bottom: 0,
    position: 'absolute',
    width: '100%',
  },
  timerFace: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 94,
    height: 188,
    justifyContent: 'center',
    width: 188,
  },
  timerText: {
    color: '#0F172A',
    fontSize: 46,
    fontWeight: '900',
  },
  timerLabel: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
  },
  controls: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 52,
  },
  secondaryButtonText: {
    color: '#2563EB',
    fontSize: 15,
    fontWeight: '800',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 52,
  },
  primaryButtonDisabled: {
    opacity: 0.75,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  sessionCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 14,
    marginTop: 16,
    padding: 16,
  },
  sessionIcon: {
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  sessionCopy: {
    flex: 1,
  },
  sessionTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
  },
  sessionMeta: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  rhythmCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 16,
    padding: 16,
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '800',
  },
  rhythmRow: {
    alignItems: 'center',
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  rhythmLabel: {
    color: '#475569',
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    paddingRight: 12,
  },
  rhythmValue: {
    color: '#0F172A',
    flex: 1,
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'right',
  },
});
