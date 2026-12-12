import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner, Card, EmptyState, LoadingState, ProgressBar, SectionHeader, StatTile } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { addDays, calculateStreak, formatMinutes, isSameLocalDay, weekdayLabels } from '@/lib/date';
import { supabase } from '@/lib/supabase';

type FocusSessionRow = {
  duration_minutes: number;
  id: string;
  started_at: string;
  subject_id: string | null;
  task_id: string | null;
};

type TaskRow = {
  id: string;
  status: string;
  subject: string;
  subject_id: string | null;
};

type SubjectRow = {
  color: string;
  id: string;
  name: string;
};

export default function StatsScreen() {
  const { session } = useAuth();
  const { colors, timerPreferences } = usePreferences();
  const userId = session?.user.id;
  const [focusSessions, setFocusSessions] = useState<FocusSessionRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');

  const fetchStats = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) {
        setIsLoading(false);
        setScreenError('Log in to load your stats.');
        return;
      }

      if (!options?.silent) {
        setIsLoading(true);
      }

      setScreenError('');

      const [sessionsResult, tasksResult, subjectsResult] = await Promise.all([
        supabase
          .from('focus_sessions')
          .select('id,task_id,subject_id,duration_minutes,started_at')
          .eq('user_id', userId)
          .eq('completed', true)
          .eq('session_type', 'focus')
          .order('started_at', { ascending: false }),
        supabase.from('tasks').select('id,subject,subject_id,status').eq('user_id', userId),
        supabase.from('subjects').select('id,name,color').eq('user_id', userId),
      ]);

      setIsLoading(false);

      const error = sessionsResult.error ?? tasksResult.error ?? subjectsResult.error;

      if (error) {
        setScreenError(error.message);
        return;
      }

      setFocusSessions((sessionsResult.data ?? []) as FocusSessionRow[]);
      setTasks((tasksResult.data ?? []) as TaskRow[]);
      setSubjects((subjectsResult.data ?? []) as SubjectRow[]);
    },
    [userId],
  );

  useFocusRefresh(fetchStats);

  const lastSevenDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(new Date(), index - 6);
      const minutes = focusSessions
        .filter((focusSession) => isSameLocalDay(new Date(focusSession.started_at), date))
        .reduce((sum, focusSession) => sum + focusSession.duration_minutes, 0);

      return { isToday: index === 6, label: weekdayLabels[date.getDay()], minutes };
    });
  }, [focusSessions]);

  const weekMinutes = lastSevenDays.reduce((sum, day) => sum + day.minutes, 0);
  const todayMinutes = lastSevenDays[6].minutes;
  const maxMinutes = Math.max(timerPreferences.dailyGoalMinutes, ...lastSevenDays.map((day) => day.minutes), 1);
  const goalLinePercent = (timerPreferences.dailyGoalMinutes / maxMinutes) * 100;
  const totalMinutes = focusSessions.reduce((sum, focusSession) => sum + focusSession.duration_minutes, 0);
  const streak = useMemo(
    () => calculateStreak(focusSessions.map((focusSession) => new Date(focusSession.started_at))),
    [focusSessions],
  );
  const completedTasks = tasks.filter((task) => task.status === 'complete').length;
  const completionRate = tasks.length ? completedTasks / tasks.length : 0;

  const subjectBreakdown = useMemo(() => {
    const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
    const taskById = new Map(tasks.map((task) => [task.id, task]));
    const totals = new Map<string, { color: string; minutes: number; name: string }>();

    focusSessions.forEach((focusSession) => {
      const task = focusSession.task_id ? taskById.get(focusSession.task_id) : undefined;
      const subject = subjectById.get(focusSession.subject_id ?? task?.subject_id ?? '');
      const name = subject?.name ?? task?.subject ?? 'Unassigned';
      const key = subject?.id ?? name.toLowerCase();
      const current = totals.get(key) ?? { color: subject?.color ?? colors.subtle, minutes: 0, name };

      totals.set(key, { ...current, minutes: current.minutes + focusSession.duration_minutes });
    });

    return Array.from(totals.entries())
      .map(([key, value]) => ({ key, ...value }))
      .sort((first, second) => second.minutes - first.minutes);
  }, [colors.subtle, focusSessions, subjects, tasks]);

  return (
    <Screen onRefresh={() => fetchStats({ silent: true })}>
      <ScreenHeader subtitle="Effort, rhythm and balance at a glance." title="Stats" />

      {screenError ? <Banner actionLabel="Retry" message={screenError} onAction={() => fetchStats()} /> : null}

      {isLoading ? (
        <LoadingState text="Crunching your numbers…" />
      ) : (
        <>
          <View style={styles.grid}>
            <StatTile icon="today" label="Today" value={formatMinutes(todayMinutes)} />
            <StatTile icon="date-range" label="Last 7 days" tint={colors.accent} value={formatMinutes(weekMinutes)} />
          </View>
          <View style={styles.grid}>
            <StatTile
              icon="local-fire-department"
              label="Day streak"
              tint={colors.warning}
              value={streak}
            />
            <StatTile icon="timer" label="Sessions" tint={colors.primary} value={focusSessions.length} />
            <StatTile icon="all-inclusive" label="All time" tint={colors.success} value={formatMinutes(totalMinutes)} />
          </View>

          <SectionHeader title="Last 7 days" />
          <Card>
            <View style={styles.chartHeader}>
              <Text style={[styles.chartTotal, { color: colors.text }]}>{formatMinutes(weekMinutes)}</Text>
              <Text style={[styles.chartMeta, { color: colors.muted }]}>
                avg {formatMinutes(Math.round(weekMinutes / 7))}/day · goal {timerPreferences.dailyGoalMinutes}m
              </Text>
            </View>
            <View style={styles.chart}>
              <View
                pointerEvents="none"
                style={[styles.goalLine, { borderColor: colors.warning, bottom: `${goalLinePercent}%` }]}
              />
              {lastSevenDays.map((day, index) => (
                <View key={`${day.label}-${index}`} style={styles.barColumn}>
                  <Text style={[styles.barValue, { color: day.minutes ? colors.text : 'transparent' }]}>
                    {day.minutes}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          backgroundColor: day.isToday ? colors.primary : `${colors.primary}66`,
                          height: `${(day.minutes / maxMinutes) * 100}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      { color: day.isToday ? colors.primary : colors.muted },
                      day.isToday && styles.barLabelToday,
                    ]}>
                    {day.isToday ? 'Today' : day.label}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          <SectionHeader title="Tasks" />
          <Card>
            <View style={styles.taskRow}>
              <Text style={[styles.taskValue, { color: colors.text }]}>{Math.round(completionRate * 100)}%</Text>
              <Text style={[styles.taskMeta, { color: colors.muted }]}>
                {completedTasks} of {tasks.length} tasks completed
              </Text>
            </View>
            <ProgressBar color={colors.success} progress={completionRate} />
          </Card>

          <SectionHeader title="Subject balance" />
          {subjectBreakdown.length === 0 ? (
            <EmptyState
              icon="pie-chart-outline"
              text="Pick a task or subject on the Focus tab before you start the timer to see this fill in."
              title="No subject time yet"
            />
          ) : (
            <Card style={styles.balanceCard}>
              {subjectBreakdown.map((subject) => {
                const share = totalMinutes ? subject.minutes / totalMinutes : 0;

                return (
                  <View key={subject.key} style={styles.balanceRow}>
                    <View style={styles.balanceTop}>
                      <View style={[styles.balanceDot, { backgroundColor: subject.color }]} />
                      <Text numberOfLines={1} style={[styles.balanceName, { color: colors.text }]}>
                        {subject.name}
                      </Text>
                      <Text style={[styles.balanceValue, { color: colors.muted }]}>
                        {formatMinutes(subject.minutes)} · {Math.round(share * 100)}%
                      </Text>
                    </View>
                    <ProgressBar color={subject.color} progress={share} />
                  </View>
                );
              })}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  chartHeader: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  chartTotal: {
    fontSize: 24,
    fontWeight: '800',
  },
  chartMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  // Margins (not padding) leave room for the value and day labels, so the
  // goal line and the bars measure their height against the same box.
  chart: {
    flexDirection: 'row',
    gap: spacing.sm,
    height: 140,
    marginBottom: 22,
    marginTop: spacing.lg + 18,
  },
  goalLine: {
    borderStyle: 'dashed',
    borderTopWidth: 1,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  barColumn: {
    alignItems: 'center',
    flex: 1,
  },
  barValue: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    marginBottom: 4,
    position: 'absolute',
    top: -16,
  },
  barTrack: {
    flex: 1,
    justifyContent: 'flex-end',
    width: '70%',
  },
  barFill: {
    borderRadius: radius.sm / 2,
    minHeight: 3,
    width: '100%',
  },
  barLabel: {
    bottom: -20,
    fontSize: 11,
    fontWeight: '500',
    position: 'absolute',
  },
  barLabelToday: {
    fontWeight: '800',
  },
  taskRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  taskValue: {
    fontSize: 24,
    fontWeight: '800',
  },
  taskMeta: {
    fontSize: 13,
  },
  balanceCard: {
    gap: spacing.lg,
  },
  balanceRow: {
    gap: spacing.sm,
  },
  balanceTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  balanceDot: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  balanceName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  balanceValue: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
