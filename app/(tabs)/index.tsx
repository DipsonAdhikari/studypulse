import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Href, router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressRing } from '@/components/ui/progress-ring';
import {
  Badge,
  Banner,
  Card,
  EmptyState,
  IconName,
  SectionHeader,
  StatTile,
} from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import {
  addDays,
  calculateStreak,
  daysUntil,
  formatCountdown,
  formatLongDate,
  formatRelativeDate,
  formatTimeRange,
  getGreeting,
  isSameLocalDay,
  todayKey,
  weekdayLabels,
} from '@/lib/date';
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
  duration_minutes: number;
  started_at: string;
};

type ScheduleBlockRow = {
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
  repeat_type: 'daily' | 'none' | 'weekly';
  start_time: string | null;
  title: string;
};

type SubjectRow = {
  color: string | null;
  exam_date: string | null;
  id: string;
  name: string;
};

export default function HomeScreen() {
  const { session } = useAuth();
  const { colors, timerPreferences } = usePreferences();
  const { fullName } = useProfile();
  const userId = session?.user.id;
  const email = session?.user.email ?? '';
  const displayName = fullName || email.split('@')[0] || 'student';
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSessionRow[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlockRow[]>([]);
  const [routines, setRoutines] = useState<RoutineRow[]>([]);
  const [routineCompletions, setRoutineCompletions] = useState<Set<string>>(new Set());
  const [exams, setExams] = useState<SubjectRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');

  const loadHomeData = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) {
        setIsLoading(false);
        return;
      }

      if (!options?.silent) {
        setIsLoading(true);
      }

      setScreenError('');
      const today = todayKey();
      const since = addDays(new Date(), -90).toISOString();

      const [tasksResult, sessionsResult, scheduleResult, routinesResult, completionsResult, subjectsResult] =
        await Promise.all([
          supabase
            .from('tasks')
            .select('id,title,subject,priority,status,due_date')
            .eq('user_id', userId)
            .neq('status', 'complete')
            .order('due_date', { ascending: true }),
          supabase
            .from('focus_sessions')
            .select('duration_minutes,started_at')
            .eq('user_id', userId)
            .eq('completed', true)
            .eq('session_type', 'focus')
            .gte('started_at', since),
          supabase
            .from('schedule_blocks')
            .select('id,title,scheduled_date,start_time,end_time,status')
            .eq('user_id', userId)
            .eq('scheduled_date', today)
            .order('start_time', { ascending: true }),
          supabase
            .from('routines')
            .select('id,title,start_time,end_time,repeat_type,days_of_week')
            .eq('user_id', userId)
            .eq('is_active', true)
            .order('start_time', { ascending: true }),
          supabase
            .from('routine_completions')
            .select('routine_id')
            .eq('user_id', userId)
            .eq('completion_date', today),
          supabase
            .from('subjects')
            .select('id,name,color,exam_date')
            .eq('user_id', userId)
            .gte('exam_date', today)
            .order('exam_date', { ascending: true })
            .limit(3),
        ]);

      const error =
        tasksResult.error ??
        sessionsResult.error ??
        scheduleResult.error ??
        routinesResult.error ??
        completionsResult.error ??
        subjectsResult.error;

      setIsLoading(false);

      if (error) {
        setScreenError(`${error.message}. If this mentions a missing table or column, run the SQL files in supabase/.`);
        return;
      }

      setTasks((tasksResult.data ?? []) as TaskRow[]);
      setFocusSessions((sessionsResult.data ?? []) as FocusSessionRow[]);
      setScheduleBlocks((scheduleResult.data ?? []) as ScheduleBlockRow[]);
      setRoutines((routinesResult.data ?? []) as RoutineRow[]);
      setRoutineCompletions(new Set((completionsResult.data ?? []).map((row) => row.routine_id as string)));
      setExams((subjectsResult.data ?? []) as SubjectRow[]);
    },
    [userId],
  );

  useFocusRefresh(loadHomeData);

  const todayMinutes = useMemo(() => {
    const now = new Date();
    return focusSessions
      .filter((focusSession) => isSameLocalDay(new Date(focusSession.started_at), now))
      .reduce((sum, focusSession) => sum + focusSession.duration_minutes, 0);
  }, [focusSessions]);
  const todaySessionCount = focusSessions.filter((focusSession) =>
    isSameLocalDay(new Date(focusSession.started_at), new Date()),
  ).length;
  const streak = useMemo(
    () => calculateStreak(focusSessions.map((focusSession) => new Date(focusSession.started_at))),
    [focusSessions],
  );
  const goal = timerPreferences.dailyGoalMinutes;
  const goalProgress = goal ? todayMinutes / goal : 0;

  const dueSoonTasks = tasks.filter((task) => {
    const diff = daysUntil(task.due_date);
    return diff !== null && diff <= 0;
  });
  const upNextTasks = tasks.slice(0, 3);
  const plannedToday = scheduleBlocks.filter((block) => block.status === 'planned');
  const nextBlock = plannedToday[0] ?? null;
  const todaysRoutines = routines.filter(shouldShowToday);
  const doneRoutines = todaysRoutines.filter((routine) => routineCompletions.has(routine.id)).length;
  const nextRoutine = todaysRoutines.find((routine) => !routineCompletions.has(routine.id)) ?? null;
  const nextExam = exams[0] ?? null;

  return (
    <Screen onRefresh={() => loadHomeData({ silent: true })}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.date, { color: colors.muted }]}>{formatLongDate()}</Text>
          <Text style={[styles.greeting, { color: colors.text }]}>
            {getGreeting()}, {displayName}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Open settings"
          accessibilityRole="button"
          onPress={() => router.navigate('/settings')}
          style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.avatarText, { color: colors.primaryOnSoft }]}>
            {displayName.charAt(0).toUpperCase()}
          </Text>
        </Pressable>
      </View>

      {screenError ? (
        <Banner actionLabel="Retry" message={screenError} onAction={() => loadHomeData()} />
      ) : null}

      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <ProgressRing
          color={colors.heroText}
          progress={goalProgress}
          size={104}
          strokeWidth={10}
          trackColor="rgba(255,255,255,0.22)">
          <Text style={[styles.heroPercent, { color: colors.heroText }]}>
            {isLoading ? '–' : `${Math.min(Math.round(goalProgress * 100), 999)}%`}
          </Text>
          <Text style={[styles.heroPercentLabel, { color: colors.heroMuted }]}>of goal</Text>
        </ProgressRing>
        <View style={styles.heroCopy}>
          <Text style={[styles.heroLabel, { color: colors.heroMuted }]}>Today&apos;s focus</Text>
          <Text style={[styles.heroValue, { color: colors.heroText }]}>
            {todayMinutes}
            <Text style={[styles.heroUnit, { color: colors.heroMuted }]}> / {goal} min</Text>
          </Text>
          <View style={styles.heroMetaRow}>
            <MaterialIcons color={colors.heroText} name="local-fire-department" size={16} />
            <Text style={[styles.heroMeta, { color: colors.heroText }]}>
              {streak > 0 ? `${streak}-day streak` : 'Start a streak today'} · {todaySessionCount} session
              {todaySessionCount === 1 ? '' : 's'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/timer')}
            style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}>
            <MaterialIcons color={colors.primary} name="play-arrow" size={20} />
            <Text style={[styles.heroButtonText, { color: colors.primary }]}>Start focus</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatTile icon="assignment" label="Open tasks" value={tasks.length} />
        <StatTile
          icon="alarm"
          label="Due / overdue"
          tint={dueSoonTasks.length ? colors.danger : colors.success}
          value={dueSoonTasks.length}
        />
        <StatTile
          icon="checklist"
          label="Routines"
          tint={colors.accent}
          value={`${doneRoutines}/${todaysRoutines.length}`}
        />
      </View>

      {nextExam ? (
        <Card onPress={() => router.push({ params: { id: nextExam.id }, pathname: '/subject/[id]' })} style={styles.examCard}>
          <View style={[styles.examIcon, { backgroundColor: colors.warningSoft }]}>
            <MaterialIcons color={colors.warning} name="school" size={22} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.examTitle, { color: colors.text }]}>{nextExam.name} exam</Text>
            <Text style={[styles.examMeta, { color: colors.muted }]}>
              {formatRelativeDate(nextExam.exam_date)} · {formatCountdown(nextExam.exam_date)}
            </Text>
          </View>
          <MaterialIcons color={colors.subtle} name="chevron-right" size={22} />
        </Card>
      ) : null}

      <SectionHeader actionLabel="Planner" onAction={() => router.navigate('/planner')} title="Today" />
      <Card style={styles.planCard}>
        <PlanRow
          href="/planner"
          icon="event"
          label="Next block"
          value={nextBlock ? nextBlock.title : 'Nothing scheduled'}
          meta={nextBlock ? formatTimeRange(nextBlock.start_time, nextBlock.end_time) : undefined}
        />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <PlanRow
          href="/planner"
          icon="checklist"
          label="Routine"
          value={nextRoutine ? nextRoutine.title : todaysRoutines.length ? 'All routines done 🎉' : 'No routines today'}
          meta={nextRoutine ? formatTimeRange(nextRoutine.start_time, nextRoutine.end_time) : undefined}
        />
      </Card>

      <View style={styles.quickRow}>
        <QuickAction href="/tasks" icon="add-task" label="Task" />
        <QuickAction href="/planner" icon="event" label="Schedule" />
        <QuickAction href="/subjects" icon="menu-book" label="Subjects" />
        <QuickAction href="/stats" icon="insights" label="Stats" />
      </View>

      <SectionHeader actionLabel="All tasks" onAction={() => router.navigate('/tasks')} title="Up next" />
      {!isLoading && upNextTasks.length === 0 ? (
        <EmptyState
          actionLabel="Add task"
          icon="task-alt"
          onAction={() => router.navigate('/tasks')}
          text="Your board is clear. Add the next assignment when it lands."
          title="No open tasks"
        />
      ) : (
        <View style={styles.taskList}>
          {upNextTasks.map((task) => {
            const diff = daysUntil(task.due_date);
            const overdue = diff !== null && diff < 0;

            return (
              <Card key={task.id} onPress={() => router.navigate('/tasks')} style={styles.taskCard}>
                <View style={[styles.priorityBar, { backgroundColor: priorityColor(task.priority, colors) }]} />
                <View style={styles.flex}>
                  <Text numberOfLines={1} style={[styles.taskTitle, { color: colors.text }]}>
                    {task.title}
                  </Text>
                  <Text numberOfLines={1} style={[styles.taskMeta, { color: colors.muted }]}>
                    {task.subject}
                  </Text>
                </View>
                <Badge
                  color={overdue ? colors.danger : diff === 0 ? colors.warning : colors.muted}
                  icon="schedule"
                  label={overdue ? 'Overdue' : formatRelativeDate(task.due_date)}
                />
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

function PlanRow({
  href,
  icon,
  label,
  meta,
  value,
}: {
  href: Href;
  icon: IconName;
  label: string;
  meta?: string;
  value: string;
}) {
  const { colors } = usePreferences();

  return (
    <Pressable accessibilityRole="button" onPress={() => router.navigate(href)} style={styles.planRow}>
      <View style={[styles.planIcon, { backgroundColor: colors.primarySoft }]}>
        <MaterialIcons color={colors.primary} name={icon} size={19} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.planLabel, { color: colors.muted }]}>{label}</Text>
        <Text numberOfLines={1} style={[styles.planValue, { color: colors.text }]}>
          {value}
        </Text>
      </View>
      {meta ? <Text style={[styles.planMeta, { color: colors.muted }]}>{meta}</Text> : null}
    </Pressable>
  );
}

function QuickAction({ href, icon, label }: { href: Href; icon: IconName; label: string }) {
  const { colors } = usePreferences();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate(href)}
      style={({ pressed }) => [
        styles.quickAction,
        { backgroundColor: colors.card, borderColor: colors.border },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.quickIcon, { backgroundColor: colors.primarySoft }]}>
        <MaterialIcons color={colors.primary} name={icon} size={20} />
      </View>
      <Text style={[styles.quickText, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function priorityColor(priority: TaskRow['priority'], colors: ReturnType<typeof usePreferences>['colors']) {
  if (priority === 'High') {
    return colors.danger;
  }

  if (priority === 'Medium') {
    return colors.warning;
  }

  return colors.success;
}

function shouldShowToday(routine: RoutineRow) {
  if (routine.repeat_type === 'weekly') {
    return (routine.days_of_week ?? []).includes(weekdayLabels[new Date().getDay()]);
  }

  return true;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  headerCopy: {
    flex: 1,
  },
  date: {
    fontSize: 13,
    fontWeight: '600',
  },
  greeting: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  avatar: {
    alignItems: 'center',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  avatarText: {
    fontSize: 19,
    fontWeight: '800',
  },
  hero: {
    alignItems: 'center',
    borderRadius: radius.xl,
    flexDirection: 'row',
    gap: spacing.xl,
    padding: spacing.xl,
  },
  heroPercent: {
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  heroPercentLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  heroCopy: {
    flex: 1,
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroValue: {
    fontSize: 30,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    marginTop: 2,
  },
  heroUnit: {
    fontSize: 15,
    fontWeight: '600',
  },
  heroMetaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    marginTop: 6,
  },
  heroMeta: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  heroButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 4,
    marginTop: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  heroButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.md,
  },
  examCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  examIcon: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  examTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  examMeta: {
    fontSize: 13,
    marginTop: 2,
  },
  planCard: {
    paddingVertical: spacing.sm,
  },
  planRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  planIcon: {
    alignItems: 'center',
    borderRadius: radius.sm,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  planLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  planValue: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 1,
  },
  planMeta: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 50,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.md,
  },
  quickAction: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    gap: 6,
    paddingVertical: 14,
  },
  quickIcon: {
    alignItems: 'center',
    borderRadius: radius.sm,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  quickText: {
    fontSize: 12,
    fontWeight: '600',
  },
  taskList: {
    gap: 10,
  },
  taskCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 14,
  },
  priorityBar: {
    alignSelf: 'stretch',
    borderRadius: 2,
    width: 4,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  taskMeta: {
    fontSize: 13,
    marginTop: 2,
  },
});
