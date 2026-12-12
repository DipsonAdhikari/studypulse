import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  EmptyState,
  IconButton,
  LoadingState,
  SegmentedControl,
  Stepper,
  TextField,
} from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { AppColors, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { confirmAction } from '@/lib/confirm';
import { addDays, daysUntil, formatRelativeDate, isValidDateKey, toDateKey, todayKey } from '@/lib/date';
import { supabase } from '@/lib/supabase';

type TaskPriority = 'High' | 'Medium' | 'Low';
type TaskStatus = 'todo' | 'in_progress' | 'complete';
type TaskFilter = 'all' | 'open' | 'complete';

type TaskRow = {
  completed_at: string | null;
  completed_pomodoros: number;
  created_at?: string;
  description: string | null;
  due_date: string;
  estimated_pomodoros: number;
  id: string;
  priority: TaskPriority;
  status: TaskStatus;
  subject: string;
  subject_id: string | null;
  title: string;
  user_id: string;
};

type SubjectOption = {
  color: string;
  id: string;
  name: string;
};

type TaskFormState = {
  dueDate: string;
  estimatedPomodoros: number;
  priority: TaskPriority;
  status: TaskStatus;
  subject: string;
  title: string;
};

type TaskGroup = { key: string; tasks: TaskRow[]; title: string };

const taskColumns =
  'id,user_id,subject_id,subject,title,description,priority,status,due_date,estimated_pomodoros,completed_pomodoros,created_at,completed_at';
const priorityOrder: Record<TaskPriority, number> = { High: 0, Low: 2, Medium: 1 };

function makeEmptyForm(): TaskFormState {
  return {
    dueDate: todayKey(),
    estimatedPomodoros: 1,
    priority: 'Medium',
    status: 'todo',
    subject: '',
    title: '',
  };
}

export default function TasksScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('open');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [form, setForm] = useState<TaskFormState>(makeEmptyForm);

  const subjectByName = useMemo(
    () => new Map(subjects.map((subject) => [subject.name.trim().toLowerCase(), subject])),
    [subjects],
  );
  const openCount = tasks.filter((task) => task.status !== 'complete').length;
  const doneCount = tasks.length - openCount;
  const dueDateError = form.dueDate && !isValidDateKey(form.dueDate) ? 'Use the format YYYY-MM-DD.' : '';
  const canSave =
    form.title.trim().length > 0 &&
    form.subject.trim().length > 0 &&
    isValidDateKey(form.dueDate) &&
    !isSaving;

  const groups = useMemo(() => {
    const query = search.trim().toLowerCase();
    const visible = tasks.filter((task) => {
      if (filter === 'open' && task.status === 'complete') {
        return false;
      }

      if (filter === 'complete' && task.status !== 'complete') {
        return false;
      }

      return !query || task.title.toLowerCase().includes(query) || task.subject.toLowerCase().includes(query);
    });

    return groupTasks(visible);
  }, [filter, search, tasks]);

  const fetchTasks = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) {
        setIsLoading(false);
        setScreenError('Log in to load your tasks.');
        return;
      }

      if (!options?.silent) {
        setIsLoading(true);
      }

      setScreenError('');

      const [tasksResult, subjectsResult] = await Promise.all([
        supabase.from('tasks').select(taskColumns).eq('user_id', userId).order('created_at', { ascending: false }),
        supabase.from('subjects').select('id,name,color').eq('user_id', userId).order('name', { ascending: true }),
      ]);

      setIsLoading(false);

      if (tasksResult.error || subjectsResult.error) {
        setScreenError(tasksResult.error?.message ?? subjectsResult.error?.message ?? 'Could not load tasks.');
        return;
      }

      setTasks((tasksResult.data ?? []) as TaskRow[]);
      setSubjects((subjectsResult.data ?? []) as SubjectOption[]);
    },
    [userId],
  );

  useFocusRefresh(fetchTasks);

  function openCreateSheet() {
    setEditingTask(null);
    setForm(makeEmptyForm());
    setFormError('');
    setIsSheetVisible(true);
  }

  function openEditSheet(task: TaskRow) {
    setEditingTask(task);
    setForm({
      dueDate: task.due_date ?? '',
      estimatedPomodoros: task.estimated_pomodoros || 1,
      priority: task.priority,
      status: task.status,
      subject: task.subject,
      title: task.title,
    });
    setFormError('');
    setIsSheetVisible(true);
  }

  function closeSheet() {
    if (isSaving) {
      return;
    }

    setIsSheetVisible(false);
    setEditingTask(null);
    setFormError('');
  }

  async function saveTask() {
    if (!canSave || !userId) {
      return;
    }

    setIsSaving(true);
    setFormError('');

    const subjectName = form.subject.trim();
    const matchedSubject = subjectByName.get(subjectName.toLowerCase());
    const wasComplete = editingTask?.status === 'complete';
    const payload = {
      completed_at:
        form.status === 'complete'
          ? wasComplete
            ? editingTask?.completed_at ?? new Date().toISOString()
            : new Date().toISOString()
          : null,
      due_date: form.dueDate.trim(),
      estimated_pomodoros: Math.max(1, form.estimatedPomodoros),
      priority: form.priority,
      status: form.status,
      subject: matchedSubject?.name ?? subjectName,
      subject_id: matchedSubject?.id ?? null,
      title: form.title.trim(),
      user_id: userId,
    };

    const request = editingTask
      ? supabase.from('tasks').update(payload).eq('id', editingTask.id).eq('user_id', userId)
      : supabase.from('tasks').insert({ ...payload, completed_pomodoros: 0, description: '' });
    const { data, error } = await request.select(taskColumns).single();

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    const saved = data as TaskRow;
    setTasks((current) =>
      editingTask ? current.map((task) => (task.id === saved.id ? saved : task)) : [saved, ...current],
    );
    setIsSheetVisible(false);
    setEditingTask(null);
  }

  async function deleteTask(task: TaskRow) {
    if (!userId) {
      return;
    }

    const confirmed = await confirmAction({
      message: `"${task.title}" will be removed permanently.`,
      title: 'Delete task?',
    });

    if (!confirmed) {
      return;
    }

    setActiveTaskId(task.id);
    const { error } = await supabase.from('tasks').delete().eq('id', task.id).eq('user_id', userId);
    setActiveTaskId(null);

    if (error) {
      setFormError(error.message);
      setScreenError(error.message);
      return;
    }

    setTasks((current) => current.filter((item) => item.id !== task.id));
    setIsSheetVisible(false);
    setEditingTask(null);
  }

  async function toggleComplete(task: TaskRow) {
    if (!userId) {
      return;
    }

    const nextStatus: TaskStatus = task.status === 'complete' ? 'todo' : 'complete';
    const optimistic = {
      ...task,
      completed_at: nextStatus === 'complete' ? new Date().toISOString() : null,
      status: nextStatus,
    };

    setActiveTaskId(task.id);
    setScreenError('');
    setTasks((current) => current.map((item) => (item.id === task.id ? optimistic : item)));

    const { error } = await supabase
      .from('tasks')
      .update({ completed_at: optimistic.completed_at, status: nextStatus })
      .eq('id', task.id)
      .eq('user_id', userId);

    setActiveTaskId(null);

    if (error) {
      setScreenError(error.message);
      setTasks((current) => current.map((item) => (item.id === task.id ? task : item)));
    }
  }

  function focusOnTask(task: TaskRow) {
    router.navigate({ params: { taskId: task.id }, pathname: '/timer' });
  }

  return (
    <Screen onRefresh={() => fetchTasks({ silent: true })}>
      <ScreenHeader
        right={<IconButton accessibilityLabel="Add task" icon="add" onPress={openCreateSheet} tone="primary" />}
        subtitle={`${openCount} open · ${doneCount} done`}
        title="Tasks"
      />

      <TextField
        autoCapitalize="none"
        clearButtonMode="while-editing"
        icon="search"
        onChangeText={setSearch}
        placeholder="Search tasks or subjects"
        returnKeyType="search"
        value={search}
      />

      <SegmentedControl
        onChange={setFilter}
        options={[
          { label: `Open (${openCount})`, value: 'open' },
          { label: `Done (${doneCount})`, value: 'complete' },
          { label: 'All', value: 'all' },
        ]}
        value={filter}
      />

      <View style={styles.list}>
        {screenError ? <Banner actionLabel="Retry" message={screenError} onAction={() => fetchTasks()} /> : null}

        {isLoading ? (
          <LoadingState text="Loading your tasks…" />
        ) : groups.length === 0 ? (
          <EmptyState
            actionLabel={search ? undefined : 'New task'}
            icon={search ? 'search-off' : filter === 'complete' ? 'hourglass-empty' : 'task-alt'}
            onAction={search ? undefined : openCreateSheet}
            text={
              search
                ? 'No tasks match your search.'
                : filter === 'complete'
                  ? 'Finished tasks will show up here.'
                  : 'Add your next assignment and break it into focus sessions.'
            }
            title={search ? 'No matches' : filter === 'complete' ? 'Nothing finished yet' : 'All caught up'}
          />
        ) : (
          groups.map((group) => (
            <View key={group.key} style={styles.group}>
              <Text style={[styles.groupTitle, { color: group.key === 'overdue' ? colors.danger : colors.muted }]}>
                {group.title} · {group.tasks.length}
              </Text>
              {group.tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  busy={activeTaskId === task.id}
                  colors={colors}
                  onEdit={() => openEditSheet(task)}
                  onFocus={() => focusOnTask(task)}
                  onToggle={() => toggleComplete(task)}
                  subjectColor={subjectByName.get(task.subject.trim().toLowerCase())?.color}
                  task={task}
                />
              ))}
            </View>
          ))
        )}
      </View>

      <Sheet
        footer={
          <>
            {editingTask ? (
              <Button
                icon="delete-outline"
                label="Delete"
                loading={activeTaskId === editingTask.id}
                onPress={() => deleteTask(editingTask)}
                variant="danger"
              />
            ) : null}
            <Button
              disabled={!canSave}
              label={editingTask ? 'Save changes' : 'Add task'}
              loading={isSaving}
              onPress={saveTask}
              style={styles.flex}
            />
          </>
        }
        onClose={closeSheet}
        subtitle="Synced to your StudyPulse account."
        title={editingTask ? 'Edit task' : 'New task'}
        visible={isSheetVisible}>
        {formError ? <Banner message={formError} /> : null}

        <TextField
          autoFocus={!editingTask}
          label="Title"
          onChangeText={(title) => setForm((current) => ({ ...current, title }))}
          placeholder="Finish calculus problem set"
          value={form.title}
        />

        <TextField
          hint={subjects.length ? 'Pick a subject below or type a new one.' : undefined}
          label="Subject"
          onChangeText={(subject) => setForm((current) => ({ ...current, subject }))}
          placeholder="Mathematics"
          value={form.subject}
        />
        {subjects.length ? (
          <ChipGroup
            onSelect={(subjectId) => {
              const subject = subjects.find((item) => item.id === subjectId);
              if (subject) {
                setForm((current) => ({ ...current, subject: subject.name }));
              }
            }}
            options={subjects.map((subject) => ({ dotColor: subject.color, label: subject.name, value: subject.id }))}
            scrollable
            selected={subjectByName.get(form.subject.trim().toLowerCase())?.id ?? null}
          />
        ) : null}

        <TextField
          autoCapitalize="none"
          error={dueDateError}
          label="Due date"
          onChangeText={(dueDate) => setForm((current) => ({ ...current, dueDate }))}
          placeholder="YYYY-MM-DD"
          value={form.dueDate}
        />
        <ChipGroup
          onSelect={(dueDate) => setForm((current) => ({ ...current, dueDate }))}
          options={[
            { label: 'Today', value: todayKey() },
            { label: 'Tomorrow', value: toDateKey(addDays(new Date(), 1)) },
            { label: 'In 3 days', value: toDateKey(addDays(new Date(), 3)) },
            { label: 'Next week', value: toDateKey(addDays(new Date(), 7)) },
          ]}
          selected={form.dueDate}
        />

        <ChipGroup
          label="Priority"
          onSelect={(priority) => setForm((current) => ({ ...current, priority }))}
          options={[
            { dotColor: colors.danger, label: 'High', value: 'High' as TaskPriority },
            { dotColor: colors.warning, label: 'Medium', value: 'Medium' as TaskPriority },
            { dotColor: colors.success, label: 'Low', value: 'Low' as TaskPriority },
          ]}
          selected={form.priority}
        />

        <ChipGroup
          label="Status"
          onSelect={(status) => setForm((current) => ({ ...current, status }))}
          options={[
            { label: 'To do', value: 'todo' as TaskStatus },
            { label: 'In progress', value: 'in_progress' as TaskStatus },
            { label: 'Complete', value: 'complete' as TaskStatus },
          ]}
          selected={form.status}
        />

        <Stepper
          label="Focus sessions needed"
          max={20}
          onChange={(estimatedPomodoros) => setForm((current) => ({ ...current, estimatedPomodoros }))}
          value={form.estimatedPomodoros}
        />
      </Sheet>
    </Screen>
  );
}

function TaskCard({
  busy,
  colors,
  onEdit,
  onFocus,
  onToggle,
  subjectColor,
  task,
}: {
  busy: boolean;
  colors: AppColors;
  onEdit: () => void;
  onFocus: () => void;
  onToggle: () => void;
  subjectColor?: string;
  task: TaskRow;
}) {
  const isDone = task.status === 'complete';
  const diff = daysUntil(task.due_date);
  const overdue = !isDone && diff !== null && diff < 0;
  const dueColor = overdue ? colors.danger : !isDone && diff === 0 ? colors.warning : colors.muted;
  const estimated = task.estimated_pomodoros || 1;

  return (
    <Card onPress={onEdit} style={styles.taskCard}>
      <Pressable
        accessibilityLabel={isDone ? 'Mark as not done' : 'Mark as done'}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isDone }}
        disabled={busy}
        hitSlop={8}
        onPress={onToggle}
        style={[
          styles.check,
          { borderColor: isDone ? colors.success : colors.subtle },
          isDone && { backgroundColor: colors.success },
        ]}>
        {busy ? (
          <ActivityIndicator color={isDone ? colors.onPrimary : colors.primary} size="small" />
        ) : isDone ? (
          <MaterialIcons color={colors.onPrimary} name="check" size={16} />
        ) : null}
      </Pressable>

      <View style={styles.taskBody}>
        <Text
          numberOfLines={2}
          style={[styles.taskTitle, { color: isDone ? colors.muted : colors.text }, isDone && styles.taskTitleDone]}>
          {task.title}
        </Text>
        <View style={styles.taskMetaRow}>
          <View style={[styles.subjectDot, { backgroundColor: subjectColor ?? colors.subtle }]} />
          <Text numberOfLines={1} style={[styles.taskSubject, { color: colors.muted }]}>
            {task.subject}
          </Text>
        </View>
        <View style={styles.badges}>
          <Badge
            color={dueColor}
            icon="event"
            label={overdue ? `Overdue · ${formatRelativeDate(task.due_date)}` : formatRelativeDate(task.due_date)}
          />
          <Badge color={priorityColor(task.priority, colors)} icon="flag" label={task.priority} />
          <Badge
            color={colors.primary}
            icon="timer"
            label={`${task.completed_pomodoros ?? 0}/${estimated}`}
          />
          {task.status === 'in_progress' ? <Badge color={colors.warning} label="In progress" /> : null}
        </View>
      </View>

      {!isDone ? (
        <IconButton accessibilityLabel={`Focus on ${task.title}`} icon="play-arrow" onPress={onFocus} size={38} />
      ) : null}
    </Card>
  );
}

function groupTasks(tasks: TaskRow[]): TaskGroup[] {
  const buckets: Record<string, TaskGroup> = {
    complete: { key: 'complete', tasks: [], title: 'Completed' },
    later: { key: 'later', tasks: [], title: 'Later' },
    noDate: { key: 'noDate', tasks: [], title: 'No due date' },
    overdue: { key: 'overdue', tasks: [], title: 'Overdue' },
    today: { key: 'today', tasks: [], title: 'Today' },
    week: { key: 'week', tasks: [], title: 'This week' },
  };

  tasks.forEach((task) => {
    if (task.status === 'complete') {
      buckets.complete.tasks.push(task);
      return;
    }

    const diff = daysUntil(task.due_date);

    if (diff === null) {
      buckets.noDate.tasks.push(task);
    } else if (diff < 0) {
      buckets.overdue.tasks.push(task);
    } else if (diff === 0) {
      buckets.today.tasks.push(task);
    } else if (diff <= 7) {
      buckets.week.tasks.push(task);
    } else {
      buckets.later.tasks.push(task);
    }
  });

  const byDueThenPriority = (first: TaskRow, second: TaskRow) =>
    (first.due_date ?? '').localeCompare(second.due_date ?? '') ||
    priorityOrder[first.priority] - priorityOrder[second.priority];

  buckets.complete.tasks.sort((first, second) => (second.completed_at ?? '').localeCompare(first.completed_at ?? ''));

  return ['overdue', 'today', 'week', 'later', 'noDate', 'complete']
    .map((key) => buckets[key])
    .map((group) => (group.key === 'complete' ? group : { ...group, tasks: group.tasks.sort(byDueThenPriority) }))
    .filter((group) => group.tasks.length > 0);
}

function priorityColor(priority: TaskPriority, colors: AppColors) {
  if (priority === 'High') {
    return colors.danger;
  }

  if (priority === 'Medium') {
    return colors.warning;
  }

  return colors.success;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    marginTop: spacing.lg,
  },
  group: {
    gap: 10,
    marginBottom: spacing.xl,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  taskCard: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    padding: 14,
  },
  check: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 26,
    justifyContent: 'center',
    marginTop: 1,
    width: 26,
  },
  taskBody: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
  },
  taskMetaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  subjectDot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  taskSubject: {
    flex: 1,
    fontSize: 13,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
});
