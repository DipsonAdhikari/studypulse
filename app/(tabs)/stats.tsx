import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { supabase } from '@/lib/supabase';

type TaskStatus = 'todo' | 'in_progress' | 'complete';

type FocusSessionRow = {
  id: string;
  user_id: string;
  task_id: string | null;
  subject_id: string | null;
  duration_minutes: number;
  session_type: string;
  started_at: string;
  ended_at: string | null;
  completed: boolean;
};

type TaskRow = {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  subject_id: string | null;
  status: TaskStatus;
  completed_pomodoros: number;
};

type SubjectRow = {
  id: string;
  user_id: string;
  name: string;
  color: string;
};

const focusSessionColumns =
  'id,user_id,task_id,subject_id,duration_minutes,session_type,started_at,ended_at,completed';
const taskColumns = 'id,user_id,title,subject,subject_id,status,completed_pomodoros';
const subjectColumns = 'id,user_id,name,color';
const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function StatsScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [focusSessions, setFocusSessions] = useState<FocusSessionRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');

  const fetchStats = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      setScreenError('Log in to load your stats.');
      return;
    }

    setIsLoading(true);
    setScreenError('');

    const [sessionsResult, tasksResult, subjectsResult] = await Promise.all([
      supabase
        .from('focus_sessions')
        .select(focusSessionColumns)
        .eq('user_id', userId)
        .order('started_at', { ascending: false }),
      supabase.from('tasks').select(taskColumns).eq('user_id', userId),
      supabase.from('subjects').select(subjectColumns).eq('user_id', userId),
    ]);

    if (sessionsResult.error || tasksResult.error || subjectsResult.error) {
      setScreenError(
        sessionsResult.error?.message ??
          tasksResult.error?.message ??
          subjectsResult.error?.message ??
          'Could not load stats.',
      );
      setIsLoading(false);
      return;
    }

    setFocusSessions((sessionsResult.data ?? []) as FocusSessionRow[]);
    setTasks((tasksResult.data ?? []) as TaskRow[]);
    setSubjects((subjectsResult.data ?? []) as SubjectRow[]);
    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const completedFocusSessions = useMemo(
    () =>
      focusSessions.filter(
        (focusSession) => focusSession.completed && focusSession.session_type === 'focus',
      ),
    [focusSessions],
  );

  const todayFocusMinutes = useMemo(() => {
    const now = new Date();

    return completedFocusSessions
      .filter((focusSession) => isSameLocalDay(new Date(focusSession.started_at), now))
      .reduce((sum, focusSession) => sum + focusSession.duration_minutes, 0);
  }, [completedFocusSessions]);

  const completedPomodoros = tasks.reduce(
    (sum, task) => sum + (task.completed_pomodoros ?? 0),
    0,
  );
  const pendingTasks = tasks.filter((task) => task.status !== 'complete').length;
  const completedTasks = tasks.filter((task) => task.status === 'complete').length;
  const totalFocusMinutes = completedFocusSessions.reduce(
    (sum, focusSession) => sum + focusSession.duration_minutes,
    0,
  );

  const weeklyFocus = useMemo(() => buildWeeklyFocus(completedFocusSessions), [completedFocusSessions]);
  const maxMinutes = Math.max(...weeklyFocus.map((item) => item.minutes), 0);
  const subjectStudyTime = useMemo(
    () => buildSubjectStudyTime(completedFocusSessions, subjects, tasks),
    [completedFocusSessions, subjects, tasks],
  );
  const maxSubjectMinutes = Math.max(...subjectStudyTime.map((item) => item.minutes), 0);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Stats</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>A quick view of effort, rhythm, and balance.</Text>
          </View>
          <Pressable onPress={fetchStats} style={[styles.refreshButton, { backgroundColor: colors.elevated }]}>
            <MaterialIcons name="refresh" size={22} color={colors.primary} />
          </Pressable>
        </View>

        {screenError ? (
          <View style={[styles.errorCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <MaterialIcons name="error-outline" size={22} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{screenError}</Text>
            <Pressable onPress={fetchStats} style={[styles.retryButton, { backgroundColor: colors.card }]}>
              <Text style={[styles.retryButtonText, { color: colors.danger }]}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading ? (
          <View style={[styles.loadingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>Loading your stats...</Text>
          </View>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{todayFocusMinutes}</Text>
                <Text style={[styles.summaryLabel, { color: colors.muted }]}>Today min</Text>
              </View>
              <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{completedPomodoros}</Text>
                <Text style={[styles.summaryLabel, { color: colors.muted }]}>Pomodoros</Text>
              </View>
              <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{pendingTasks}</Text>
                <Text style={[styles.summaryLabel, { color: colors.muted }]}>Pending</Text>
              </View>
            </View>

            <View style={styles.summaryRowTight}>
              <View style={[styles.wideSummaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{completedTasks}</Text>
                <Text style={[styles.summaryLabel, { color: colors.muted }]}>Completed tasks</Text>
              </View>
              <View style={[styles.wideSummaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{formatHours(totalFocusMinutes)}</Text>
                <Text style={[styles.summaryLabel, { color: colors.muted }]}>Total focus</Text>
              </View>
            </View>

            <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Weekly focus</Text>
                <Text style={[styles.cardMeta, { color: colors.primary }]}>{totalFocusMinutes} min total</Text>
              </View>
              <View style={styles.barChart}>
                {weeklyFocus.map((item) => (
                  <View key={item.day} style={styles.barColumn}>
                    <View style={[styles.barTrack, { backgroundColor: colors.elevated }]}>
                      <View
                        style={[
                          styles.barFill,
                          { backgroundColor: colors.primary, height: `${maxMinutes ? (item.minutes / maxMinutes) * 100 : 0}%` },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barLabel, { color: colors.muted }]}>{item.day}</Text>
                  </View>
                ))}
              </View>
            </View>

            <Text style={[styles.sectionTitle, { color: colors.text }]}>Subject balance</Text>
            {subjectStudyTime.length === 0 ? (
              <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <MaterialIcons name="bar-chart" size={30} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No subject time yet</Text>
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  Complete focus sessions with a subject or task to see this fill in.
                </Text>
              </View>
            ) : (
              subjectStudyTime.map((subject) => {
                const percent = maxSubjectMinutes ? (subject.minutes / maxSubjectMinutes) * 100 : 0;

                return (
                  <View key={subject.id} style={[styles.balanceRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.balanceTop}>
                      <Text style={[styles.balanceName, { color: colors.text }]}>{subject.name}</Text>
                      <Text style={[styles.balanceValue, { color: colors.muted }]}>{subject.minutes} min</Text>
                    </View>
                    <View style={[styles.progressTrack, { backgroundColor: colors.elevated }]}>
                      <View
                        style={[
                          styles.progressFill,
                          { backgroundColor: subject.color, width: `${Math.max(percent, 4)}%` },
                        ]}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function buildWeeklyFocus(sessions: FocusSessionRow[]) {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setHours(0, 0, 0, 0);
  startOfWeek.setDate(now.getDate() - now.getDay());

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startOfWeek);
    date.setDate(startOfWeek.getDate() + index);

    const minutes = sessions
      .filter((focusSession) => isSameLocalDay(new Date(focusSession.started_at), date))
      .reduce((sum, focusSession) => sum + focusSession.duration_minutes, 0);

    return {
      day: weekdayLabels[date.getDay()],
      minutes,
    };
  });
}

function buildSubjectStudyTime(
  sessions: FocusSessionRow[],
  subjects: SubjectRow[],
  tasks: TaskRow[],
) {
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const studyTime = new Map<string, { color: string; id: string; minutes: number; name: string }>();

  sessions.forEach((focusSession) => {
    const task = focusSession.task_id ? taskById.get(focusSession.task_id) : undefined;
    const subjectId = focusSession.subject_id ?? task?.subject_id ?? null;
    const subject = subjectId ? subjectById.get(subjectId) : undefined;
    const fallbackName = task?.subject;
    const key = subject?.id ?? fallbackName;

    if (!key) {
      return;
    }

    const currentValue = studyTime.get(key) ?? {
      color: subject?.color ?? '#2563EB',
      id: key,
      minutes: 0,
      name: subject?.name ?? fallbackName ?? 'Unassigned',
    };

    studyTime.set(key, {
      ...currentValue,
      minutes: currentValue.minutes + focusSession.duration_minutes,
    });
  });

  return Array.from(studyTime.values()).sort((a, b) => b.minutes - a.minutes);
}

function formatHours(minutes: number) {
  if (minutes < 60) {
    return `${minutes}m`;
  }

  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function isSameLocalDay(firstDate: Date, secondDate: Date) {
  return (
    firstDate.getFullYear() === secondDate.getFullYear() &&
    firstDate.getMonth() === secondDate.getMonth() &&
    firstDate.getDate() === secondDate.getDate()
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
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  refreshButton: {
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  loadingCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    marginTop: 22,
    padding: 18,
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
    marginTop: 18,
    padding: 14,
  },
  errorText: {
    color: '#B91C1C',
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  retryButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retryButtonText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '900',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  summaryRowTight: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    padding: 14,
  },
  wideSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    padding: 14,
  },
  summaryValue: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '900',
  },
  summaryLabel: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 24,
    marginTop: 16,
    padding: 16,
  },
  cardHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '800',
  },
  cardMeta: {
    color: '#2563EB',
    fontSize: 13,
    fontWeight: '800',
  },
  barChart: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 10,
    height: 190,
    marginTop: 18,
  },
  barColumn: {
    alignItems: 'center',
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  barTrack: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    flex: 1,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    width: '100%',
  },
  barFill: {
    backgroundColor: '#2563EB',
    borderRadius: 999,
    minHeight: 4,
    width: '100%',
  },
  barLabel: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 8,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
    padding: 28,
  },
  emptyTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 12,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 5,
    textAlign: 'center',
  },
  balanceRow: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
    padding: 14,
  },
  balanceTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  balanceName: {
    color: '#0F172A',
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    paddingRight: 12,
  },
  balanceValue: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  progressTrack: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    height: 8,
    overflow: 'hidden',
  },
  progressFill: {
    borderRadius: 999,
    height: '100%',
  },
});
