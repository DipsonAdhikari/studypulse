import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  IconButton,
  LoadingState,
  SectionHeader,
  SegmentedControl,
  StatTile,
  TextField,
} from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import {
  addDays,
  daysUntil,
  formatCountdown,
  formatMinutes,
  formatRelativeDate,
  isValidDateKey,
  toDateKey,
} from '@/lib/date';
import { supabase } from '@/lib/supabase';

type Difficulty = 'Easy' | 'Medium' | 'Hard';

type SubjectDetail = {
  color: string;
  description: string | null;
  difficulty: string | null;
  exam_date: string | null;
  id: string;
  name: string;
};

type OpenTask = { due_date: string; id: string; title: string };

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [tasks, setTasks] = useState<OpenTask[]>([]);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [weekMinutes, setWeekMinutes] = useState(0);
  const [examDate, setExamDate] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [screenError, setScreenError] = useState('');
  const [message, setMessage] = useState('');

  const examError = examDate && !isValidDateKey(examDate) ? 'Use the format YYYY-MM-DD.' : '';
  const isDirty =
    !!subject &&
    ((subject.exam_date ?? '') !== examDate ||
      (subject.difficulty ?? 'Medium') !== difficulty ||
      (subject.description ?? '') !== description);

  const loadSubject = useCallback(
    async (options?: LoadOptions) => {
      if (!id || !userId) {
        setIsLoading(false);
        return;
      }

      if (!options?.silent) {
        setIsLoading(true);
      }

      setScreenError('');

      const [subjectResult, sessionsResult] = await Promise.all([
        supabase
          .from('subjects')
          .select('id,name,color,exam_date,difficulty,description')
          .eq('id', id)
          .eq('user_id', userId)
          .single(),
        supabase
          .from('focus_sessions')
          .select('duration_minutes,started_at')
          .eq('user_id', userId)
          .eq('subject_id', id)
          .eq('completed', true),
      ]);

      if (subjectResult.error) {
        setIsLoading(false);
        setScreenError(
          `${subjectResult.error.message}. If this mentions missing columns, run supabase/subjects_metadata.sql.`,
        );
        return;
      }

      const loaded = subjectResult.data as SubjectDetail;
      const tasksResult = await supabase
        .from('tasks')
        .select('id,title,due_date')
        .eq('user_id', userId)
        .neq('status', 'complete')
        .or(`subject_id.eq.${loaded.id},subject.eq."${loaded.name.replace(/"/g, '')}"`)
        .order('due_date', { ascending: true });

      setIsLoading(false);

      const sessions = (sessionsResult.data ?? []) as { duration_minutes: number; started_at: string }[];
      const weekStart = addDays(new Date(), -7);
      setTotalMinutes(sessions.reduce((sum, row) => sum + row.duration_minutes, 0));
      setWeekMinutes(
        sessions
          .filter((row) => new Date(row.started_at) >= weekStart)
          .reduce((sum, row) => sum + row.duration_minutes, 0),
      );
      setTasks((tasksResult.data ?? []) as OpenTask[]);
      setSubject(loaded);
      setExamDate(loaded.exam_date ?? '');
      setDifficulty((loaded.difficulty as Difficulty | null) || 'Medium');
      setDescription(loaded.description ?? '');
    },
    [id, userId],
  );

  useFocusRefresh(loadSubject);

  async function saveSubjectDetails() {
    if (!id || !userId || examError) {
      return;
    }

    setIsSaving(true);
    setScreenError('');
    setMessage('');

    const payload = {
      description: description.trim() || null,
      difficulty,
      exam_date: examDate.trim() || null,
    };
    const { error } = await supabase.from('subjects').update(payload).eq('id', id).eq('user_id', userId);

    setIsSaving(false);

    if (error) {
      setScreenError(error.message);
      return;
    }

    setSubject((current) => (current ? { ...current, ...payload } : current));
    setMessage('Subject details saved.');
  }

  const color = subject?.color ?? colors.primary;
  const examIn = daysUntil(subject?.exam_date);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} onRefresh={() => loadSubject({ silent: true })}>
      <ScreenHeader
        left={<IconButton accessibilityLabel="Go back" icon="arrow-back" onPress={() => router.back()} />}
        title={subject?.name ?? 'Subject'}
      />

      {screenError ? <Banner actionLabel="Retry" message={screenError} onAction={() => loadSubject()} /> : null}
      {message ? <Banner message={message} tone="success" /> : null}

      {isLoading ? (
        <LoadingState text="Loading subject…" />
      ) : subject ? (
        <>
          <View style={[styles.hero, { backgroundColor: color }]}>
            <View style={styles.heroRow}>
              <View style={styles.heroIcon}>
                <MaterialIcons color="#FFFFFF" name="menu-book" size={24} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{subject.name}</Text>
                <Text style={styles.heroMeta}>
                  {examIn !== null && examIn >= 0
                    ? `Exam ${formatCountdown(subject.exam_date)} · ${formatRelativeDate(subject.exam_date)}`
                    : 'No upcoming exam'}
                </Text>
              </View>
            </View>
            <Button
              icon="play-arrow"
              label="Focus on this subject"
              onPress={() => router.navigate({ params: { subjectId: subject.id }, pathname: '/timer' })}
              style={styles.heroButton}
              variant="secondary"
            />
          </View>

          <View style={styles.stats}>
            <StatTile icon="date-range" label="Last 7 days" tint={color} value={formatMinutes(weekMinutes)} />
            <StatTile icon="all-inclusive" label="All time" tint={color} value={formatMinutes(totalMinutes)} />
            <StatTile icon="assignment" label="Open tasks" tint={color} value={tasks.length} />
          </View>

          {tasks.length ? (
            <>
              <SectionHeader actionLabel="All tasks" onAction={() => router.navigate('/tasks')} title="Open tasks" />
              <Card style={styles.taskCard}>
                {tasks.slice(0, 5).map((task, index) => {
                  const diff = daysUntil(task.due_date);

                  return (
                    <View
                      key={task.id}
                      style={[
                        styles.taskRow,
                        index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                      ]}>
                      <Text numberOfLines={1} style={[styles.taskTitle, { color: colors.text }]}>
                        {task.title}
                      </Text>
                      <Badge
                        color={diff !== null && diff < 0 ? colors.danger : colors.muted}
                        label={diff !== null && diff < 0 ? 'Overdue' : formatRelativeDate(task.due_date)}
                      />
                    </View>
                  );
                })}
              </Card>
            </>
          ) : null}

          <SectionHeader title="Details" />
          <Card>
            <TextField
              autoCapitalize="none"
              error={examError}
              hint="Leave empty if there is no exam."
              icon="event"
              label="Exam date"
              onChangeText={setExamDate}
              placeholder="YYYY-MM-DD"
              value={examDate}
            />
            <ChipGroup
              onSelect={setExamDate}
              options={[
                { label: 'In 1 week', value: toDateKey(addDays(new Date(), 7)) },
                { label: 'In 2 weeks', value: toDateKey(addDays(new Date(), 14)) },
                { label: 'In 1 month', value: toDateKey(addDays(new Date(), 30)) },
                { label: 'Clear', value: '' },
              ]}
              selected={examDate}
            />

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>DIFFICULTY</Text>
              <SegmentedControl
                onChange={setDifficulty}
                options={[
                  { label: 'Easy', value: 'Easy' },
                  { label: 'Medium', value: 'Medium' },
                  { label: 'Hard', value: 'Hard' },
                ]}
                value={difficulty}
              />
            </View>

            <TextField
              label="Notes"
              multiline
              onChangeText={setDescription}
              placeholder="Exam scope, teacher reminders, weak topics…"
              value={description}
            />

            <Button
              disabled={!isDirty || !!examError}
              label={isDirty ? 'Save details' : 'Saved'}
              loading={isSaving}
              onPress={saveSubjectDetails}
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  hero: {
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  heroRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  heroIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: radius.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  heroMeta: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  heroButton: {
    backgroundColor: '#FFFFFF',
    marginTop: spacing.lg,
  },
  stats: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.md,
  },
  taskCard: {
    paddingVertical: 4,
  },
  taskRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 12,
  },
  taskTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  field: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
  },
});
