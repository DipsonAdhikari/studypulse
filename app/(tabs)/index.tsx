import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';
import { supabase } from '@/lib/supabase';

type TaskRow = {
  due_date: string;
  id: string;
  priority: 'High' | 'Medium' | 'Low';
  status: string;
  subject: string;
  title: string;
};

type FocusSessionRow = {
  completed: boolean;
  duration_minutes: number;
  session_type: string;
  started_at: string;
};

type ScheduleBlockRow = {
  category: string;
  end_time: string | null;
  id: string;
  scheduled_date: string;
  start_time: string | null;
  status: string;
  title: string;
};

type RoutineRow = {
  days_of_week: string[] | null;
  end_time: string | null;
  id: string;
  is_active: boolean;
  repeat_type: 'daily' | 'none' | 'weekly';
  start_time: string | null;
  title: string;
};

type RoutineCompletionRow = {
  routine_id: string;
};

type SubjectRow = {
  exam_date: string | null;
  id: string;
  name: string;
};

const weekdayOptions = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const todayKey = toDateKey(new Date());

export default function HomeScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const { fullName } = useProfile();
  const userId = session?.user.id;
  const email = session?.user.email ?? '';
  const displayName = fullName || email.split('@')[0] || 'student';
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSessionRow[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlockRow[]>([]);
  const [routines, setRoutines] = useState<RoutineRow[]>([]);
  const [routineCompletions, setRoutineCompletions] = useState<Set<string>>(new Set());
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');

  const loadHomeData = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setScreenError('');

    const [tasksResult, sessionsResult, scheduleResult, routinesResult, completionsResult, subjectsResult] =
      await Promise.all([
      supabase
        .from('tasks')
        .select('id,title,subject,priority,status,due_date')
        .eq('user_id', userId)
        .order('due_date', { ascending: true }),
      supabase
        .from('focus_sessions')
        .select('duration_minutes,session_type,started_at,completed')
        .eq('user_id', userId)
        .eq('completed', true)
        .order('started_at', { ascending: false }),
      supabase
        .from('schedule_blocks')
        .select('id,title,scheduled_date,start_time,end_time,category,status')
        .eq('user_id', userId)
        .gte('scheduled_date', todayKey)
        .order('scheduled_date', { ascending: true })
        .order('start_time', { ascending: true }),
      supabase
        .from('routines')
        .select('id,title,start_time,end_time,repeat_type,days_of_week,is_active')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('start_time', { ascending: true }),
      supabase
        .from('routine_completions')
        .select('routine_id')
        .eq('user_id', userId)
        .eq('completion_date', todayKey),
      supabase
        .from('subjects')
        .select('id,name,exam_date')
        .eq('user_id', userId)
        .not('exam_date', 'is', null)
        .gte('exam_date', todayKey)
        .order('exam_date', { ascending: true }),
    ]);

    const error =
      tasksResult.error ??
      sessionsResult.error ??
      scheduleResult.error ??
      routinesResult.error ??
      completionsResult.error ??
      subjectsResult.error;

    if (error) {
      setScreenError(`${error.message}. If this mentions missing planner tables, run supabase/planner.sql.`);
      setIsLoading(false);
      return;
    }

    setTasks((tasksResult.data ?? []) as TaskRow[]);
    setFocusSessions((sessionsResult.data ?? []) as FocusSessionRow[]);
    setScheduleBlocks((scheduleResult.data ?? []) as ScheduleBlockRow[]);
    setRoutines((routinesResult.data ?? []) as RoutineRow[]);
    setRoutineCompletions(
      new Set(((completionsResult.data ?? []) as RoutineCompletionRow[]).map((completion) => completion.routine_id)),
    );
    setSubjects((subjectsResult.data ?? []) as SubjectRow[]);
    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  const todaySessions = useMemo(() => {
    const now = new Date();

    return focusSessions.filter(
      (focusSession) =>
        focusSession.session_type === 'focus' &&
        isSameLocalDay(new Date(focusSession.started_at), now),
    );
  }, [focusSessions]);

  const todayFocusMinutes = todaySessions.reduce(
    (sum, focusSession) => sum + focusSession.duration_minutes,
    0,
  );
  const pendingTasks = tasks.filter((task) => task.status !== 'complete');
  const nextTask = pendingTasks[0] ?? null;
  const todaySchedule = scheduleBlocks.filter((block) => block.scheduled_date === todayKey && block.status === 'planned');
  const nextScheduleBlock = scheduleBlocks.find((block) => block.status === 'planned') ?? null;
  const todaysRoutines = routines.filter(shouldShowToday);
  const nextRoutine = todaysRoutines.find((routine) => !routineCompletions.has(routine.id)) ?? null;
  const upcomingExam = subjects[0] ?? null;
  const greeting = getGreeting();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>StudyPulse</Text>
            <Text style={[styles.title, { color: colors.text }]}>
              {greeting}, {displayName}
            </Text>
            <Text style={[styles.dateText, { color: colors.muted }]}>{formatToday()}</Text>
          </View>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
        </View>

        {screenError ? (
          <View style={[styles.errorCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <MaterialIcons name="error-outline" size={22} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{screenError}</Text>
            <Pressable onPress={loadHomeData} style={[styles.retryButton, { backgroundColor: colors.card }]}>
              <Text style={[styles.retryText, { color: colors.danger }]}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={[styles.focusPanel, { backgroundColor: colors.primaryDark }]}>
          <View style={styles.focusCopy}>
            <Text style={styles.panelLabel}>Today&apos;s focus</Text>
            <Text style={styles.panelTitle}>
              {isLoading ? 'Loading...' : `${todayFocusMinutes} minutes`}
            </Text>
            <Text style={styles.panelMeta}>
              {todaySessions.length} completed Pomodoro{todaySessions.length === 1 ? '' : 's'} today
            </Text>
          </View>
          <View style={styles.timerBadge}>
            {isLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <MaterialIcons name="timer" size={28} color={colors.primary} />
            )}
          </View>
        </View>

        <View style={styles.statsGrid}>
          <MetricCard label="Pending tasks" value={pendingTasks.length} />
          <MetricCard label="Today pomos" value={todaySessions.length} />
          <MetricCard label="Today blocks" value={todaySchedule.length} />
        </View>

        <View style={[styles.messageCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <MaterialIcons name="auto-awesome" size={22} color={colors.warning} />
          <Text style={[styles.messageText, { color: colors.text }]}>
            Small, steady sessions beat last-minute marathons. Pick one task and give it a clean 25.
          </Text>
        </View>

        <View style={styles.quickGrid}>
          <QuickAction icon="add-task" label="Add Task" onPress={() => router.push('/tasks')} />
          <QuickAction icon="event" label="Add Schedule" onPress={() => router.push('/planner')} />
          <QuickAction icon="checklist" label="Add Routine" onPress={() => router.push('/planner')} />
          <QuickAction icon="play-circle" label="Start Timer" onPress={() => router.push('/timer')} />
          <QuickAction icon="menu-book" label="Add Subject" onPress={() => router.push('/subjects')} />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Today Plan</Text>
          <Pressable onPress={() => router.push('/planner')}>
            <Text style={[styles.sectionAction, { color: colors.primary }]}>Open planner</Text>
          </Pressable>
        </View>

        <View style={[styles.planCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <PlanRow
            icon="event"
            label="Next schedule"
            value={nextScheduleBlock ? `${nextScheduleBlock.title} · ${formatTimeRange(nextScheduleBlock.start_time, nextScheduleBlock.end_time)}` : 'No scheduled block'}
          />
          <PlanRow
            icon="checklist"
            label="Routine"
            value={nextRoutine ? `${nextRoutine.title} · ${formatTimeRange(nextRoutine.start_time, nextRoutine.end_time)}` : 'Routine clear for now'}
          />
          <PlanRow
            icon="assignment"
            label="Task"
            value={nextTask ? `${nextTask.title} · ${nextTask.due_date || 'No due date'}` : 'No pending task'}
          />
        </View>

        {upcomingExam ? (
          <View style={[styles.deadlineCard, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
            <MaterialIcons name="school" size={22} color={colors.warning} />
            <Text style={[styles.deadlineText, { color: colors.text }]}>
              Upcoming exam: {upcomingExam.name} on {upcomingExam.exam_date}
            </Text>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Up next</Text>
          <Pressable onPress={() => router.push('/tasks')}>
            <Text style={[styles.sectionAction, { color: colors.primary }]}>View tasks</Text>
          </Pressable>
        </View>

        {nextTask ? (
          <View style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.taskIcon, { backgroundColor: colors.iconSoft }]}>
              <MaterialIcons name="assignment" size={22} color={colors.accent} />
            </View>
            <View style={styles.taskCopy}>
              <Text style={[styles.taskTitle, { color: colors.text }]}>{nextTask.title}</Text>
              <Text style={[styles.taskMeta, { color: colors.muted }]}>
                {nextTask.subject} - {nextTask.due_date || 'No due date'}
              </Text>
            </View>
            <Text style={[styles.priority, { color: colors.accent }]}>{nextTask.priority}</Text>
          </View>
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialIcons name="check-circle" size={28} color={colors.success} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No pending tasks</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              Your board is clear. Add a task when the next assignment lands.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  value: string;
}) {
  const { colors } = usePreferences();

  return (
    <View style={styles.planRow}>
      <View style={[styles.planIcon, { backgroundColor: colors.elevated }]}>
        <MaterialIcons name={icon} size={19} color={colors.primary} />
      </View>
      <View style={styles.planCopy}>
        <Text style={[styles.planLabel, { color: colors.muted }]}>{label}</Text>
        <Text style={[styles.planValue, { color: colors.text }]}>{value}</Text>
      </View>
    </View>
  );
}

function MetricCard({ label, value }: { label: string; value: number }) {
  const { colors } = usePreferences();

  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  const { colors } = usePreferences();

  return (
    <Pressable
      onPress={onPress}
      style={[styles.quickAction, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.quickIcon, { backgroundColor: colors.primarySoft }]}>
        <MaterialIcons name={icon} size={21} color={colors.primary} />
      </View>
      <Text style={[styles.quickText, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) {
    return 'Good morning';
  }

  if (hour < 18) {
    return 'Good afternoon';
  }

  return 'Good evening';
}

function isSameLocalDay(firstDate: Date, secondDate: Date) {
  return (
    firstDate.getFullYear() === secondDate.getFullYear() &&
    firstDate.getMonth() === secondDate.getMonth() &&
    firstDate.getDate() === secondDate.getDate()
  );
}

function shouldShowToday(routine: RoutineRow) {
  const todayLabel = weekdayOptions[new Date().getDay()];

  if (routine.repeat_type === 'daily') {
    return true;
  }

  if (routine.repeat_type === 'weekly') {
    return (routine.days_of_week ?? []).includes(todayLabel);
  }

  return routine.repeat_type === 'none';
}

function trimTime(value: string | null) {
  return value?.slice(0, 5) ?? '';
}

function formatTimeRange(start: string | null, end: string | null) {
  return `${trimTime(start) || '--:--'} - ${trimTime(end) || '--:--'}`;
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function formatToday() {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'full',
  }).format(new Date());
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    padding: 20,
    paddingBottom: 100,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  headerCopy: {
    flex: 1,
    paddingRight: 12,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 36,
    marginTop: 4,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 6,
  },
  avatar: {
    alignItems: 'center',
    borderRadius: 8,
    height: 50,
    justifyContent: 'center',
    width: 50,
  },
  avatarText: {
    fontSize: 19,
    fontWeight: '900',
  },
  errorCard: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
    padding: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  retryButton: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '900',
  },
  focusPanel: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    padding: 20,
  },
  focusCopy: {
    flex: 1,
    paddingRight: 16,
  },
  panelLabel: {
    color: '#BFDBFE',
    fontSize: 13,
    fontWeight: '700',
  },
  panelTitle: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '900',
    marginTop: 6,
  },
  panelMeta: {
    color: '#DBEAFE',
    fontSize: 14,
    marginTop: 6,
  },
  timerBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  statCard: {
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    padding: 16,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '900',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  messageCard: {
    alignItems: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    padding: 14,
  },
  messageText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  quickGrid: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  quickAction: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    minHeight: 86,
    justifyContent: 'center',
    padding: 10,
    width: '48%',
  },
  quickIcon: {
    alignItems: 'center',
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  quickText: {
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  planCard: {
    borderRadius: 24,
    borderWidth: 1,
    gap: 14,
    marginBottom: 14,
    padding: 16,
  },
  planRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  planIcon: {
    alignItems: 'center',
    borderRadius: 16,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  planCopy: {
    flex: 1,
  },
  planLabel: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  planValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 3,
  },
  deadlineCard: {
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
    padding: 14,
  },
  deadlineText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 19,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '800',
  },
  taskCard: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
  },
  taskIcon: {
    alignItems: 'center',
    borderRadius: 8,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  taskCopy: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  taskMeta: {
    fontSize: 13,
    marginTop: 3,
  },
  priority: {
    fontSize: 12,
    fontWeight: '900',
  },
  emptyCard: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    padding: 26,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 10,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 5,
    textAlign: 'center',
  },
});
