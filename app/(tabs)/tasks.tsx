import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { supabase } from '@/lib/supabase';

type TaskPriority = 'High' | 'Medium' | 'Low';
type TaskStatus = 'todo' | 'in_progress' | 'complete';
type TaskFilter = 'all' | 'open' | 'complete';

type TaskRow = {
  id: string;
  user_id: string;
  subject_id: string | null;
  subject: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string;
  estimated_pomodoros: number;
  completed_pomodoros: number;
  created_at?: string;
  completed_at: string | null;
};

type TaskMutationPayload = {
  user_id?: string;
  subject_id?: string | null;
  subject: string;
  title: string;
  description?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string;
  estimated_pomodoros: number;
  completed_pomodoros?: number;
  completed_at?: string | null;
};

type StudyTask = {
  id: string;
  title: string;
  subject: string;
  priority: TaskPriority;
  dueDate: string;
  estimatedPomodoros: number;
  status: TaskStatus;
};

type TaskFormState = Omit<StudyTask, 'id'>;

const taskColumns =
  'id,user_id,subject_id,subject,title,description,priority,status,due_date,estimated_pomodoros,completed_pomodoros,created_at,completed_at';
const priorityOptions: TaskPriority[] = ['High', 'Medium', 'Low'];
const statusOptions: TaskStatus[] = ['todo', 'in_progress', 'complete'];
const filterOptions: { label: string; value: TaskFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'Done', value: 'complete' },
];

const emptyForm: TaskFormState = {
  title: '',
  subject: '',
  priority: 'Medium',
  dueDate: '',
  estimatedPomodoros: 1,
  status: 'todo',
};

export default function TasksScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [form, setForm] = useState<TaskFormState>(emptyForm);

  const filteredTasks = useMemo(() => {
    if (filter === 'open') {
      return tasks.filter((task) => task.status !== 'complete');
    }

    if (filter === 'complete') {
      return tasks.filter((task) => task.status === 'complete');
    }

    return tasks;
  }, [filter, tasks]);

  const completedCount = tasks.filter((task) => task.status === 'complete').length;
  const canSave =
    form.title.trim().length > 0 &&
    form.subject.trim().length > 0 &&
    form.dueDate.trim().length > 0 &&
    !isSaving;

  const fetchTasks = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      setScreenError('Log in to load your tasks.');
      return;
    }

    setIsLoading(true);
    setScreenError('');

    const { data, error } = await supabase
      .from('tasks')
      .select(taskColumns)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      setScreenError(error.message);
      setIsLoading(false);
      return;
    }

    setTasks((data ?? []).map(mapTaskRow));
    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  function openCreateModal() {
    setEditingTaskId(null);
    setForm(emptyForm);
    setFormError('');
    setIsModalVisible(true);
  }

  function openEditModal(task: StudyTask) {
    setEditingTaskId(task.id);
    setForm({
      title: task.title,
      subject: task.subject,
      priority: task.priority,
      dueDate: task.dueDate,
      estimatedPomodoros: task.estimatedPomodoros,
      status: task.status,
    });
    setFormError('');
    setIsModalVisible(true);
  }

  function closeModal() {
    if (isSaving) {
      return;
    }

    setIsModalVisible(false);
    setEditingTaskId(null);
    setForm(emptyForm);
    setFormError('');
  }

  async function saveTask() {
    if (!canSave || !userId) {
      return;
    }

    setIsSaving(true);
    setFormError('');
    setScreenError('');

    const payload = buildTaskPayload(form, {
      user_id: userId,
      includeDefaults: !editingTaskId,
    });

    if (editingTaskId) {
      const { data, error } = await supabase
        .from('tasks')
        .update(payload)
        .eq('id', editingTaskId)
        .eq('user_id', userId)
        .select(taskColumns)
        .single();

      setIsSaving(false);

      if (error) {
        setFormError(error.message);
        return;
      }

      setTasks((currentTasks) =>
        currentTasks.map((task) => (task.id === editingTaskId ? mapTaskRow(data as TaskRow) : task)),
      );
      closeModal();
      return;
    }

    const { data, error } = await supabase.from('tasks').insert(payload).select(taskColumns).single();

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    setTasks((currentTasks) => [mapTaskRow(data as TaskRow), ...currentTasks]);
    closeModal();
  }

  async function deleteTask(taskId: string) {
    if (!userId) {
      return;
    }

    setActiveTaskId(taskId);
    setScreenError('');
    setFormError('');

    const { error } = await supabase.from('tasks').delete().eq('id', taskId).eq('user_id', userId);

    setActiveTaskId(null);

    if (error) {
      setScreenError(error.message);
      setFormError(error.message);
      return;
    }

    setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId));

    if (editingTaskId === taskId) {
      closeModal();
    }
  }

  async function toggleComplete(task: StudyTask) {
    if (!userId) {
      return;
    }

    const nextStatus: TaskStatus = task.status === 'complete' ? 'todo' : 'complete';

    setActiveTaskId(task.id);
    setScreenError('');

    const { data, error } = await supabase
      .from('tasks')
      .update({
        status: nextStatus,
        completed_at: nextStatus === 'complete' ? new Date().toISOString() : null,
      } satisfies Pick<TaskMutationPayload, 'status' | 'completed_at'>)
      .eq('id', task.id)
      .eq('user_id', userId)
      .select(taskColumns)
      .single();

    setActiveTaskId(null);

    if (error) {
      setScreenError(error.message);
      return;
    }

    setTasks((currentTasks) =>
      currentTasks.map((currentTask) =>
        currentTask.id === task.id ? mapTaskRow(data as TaskRow) : currentTask,
      ),
    );
  }

  function updatePomodoroEstimate(direction: 1 | -1) {
    setForm((currentForm) => ({
      ...currentForm,
      estimatedPomodoros: Math.max(1, currentForm.estimatedPomodoros + direction),
    }));
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={[styles.title, { color: colors.text }]}>Tasks</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>Plan assignments by subject, priority, and focus blocks.</Text>
          </View>
          <Pressable onPress={openCreateModal} style={[styles.headerButton, { backgroundColor: colors.primary }]}>
            <MaterialIcons name="add" size={24} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.summaryValue, { color: colors.text }]}>{tasks.length}</Text>
            <Text style={[styles.summaryLabel, { color: colors.muted }]}>Total</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.summaryValue, { color: colors.text }]}>{tasks.length - completedCount}</Text>
            <Text style={[styles.summaryLabel, { color: colors.muted }]}>Open</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.summaryValue, { color: colors.text }]}>{completedCount}</Text>
            <Text style={[styles.summaryLabel, { color: colors.muted }]}>Done</Text>
          </View>
        </View>

        <View style={[styles.filterRow, { backgroundColor: colors.elevated }]}>
          {filterOptions.map((item) => (
            <Pressable
              key={item.value}
              onPress={() => setFilter(item.value)}
              style={[styles.filterChip, filter === item.value && { backgroundColor: colors.card }]}>
              <Text style={[styles.filterText, { color: filter === item.value ? colors.primary : colors.muted }]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {screenError ? (
          <View style={[styles.errorCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <MaterialIcons name="error-outline" size={22} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{screenError}</Text>
            <Pressable onPress={fetchTasks} style={[styles.retryButton, { backgroundColor: colors.card }]}>
              <Text style={[styles.retryButtonText, { color: colors.danger }]}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading ? (
          <View style={[styles.loadingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>Loading your tasks...</Text>
          </View>
        ) : filteredTasks.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialIcons name="assignment" size={30} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No tasks here</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>Add a task or switch filters to see more work.</Text>
          </View>
        ) : (
          filteredTasks.map((task) => (
            <View key={task.id} style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                disabled={activeTaskId === task.id}
                onPress={() => toggleComplete(task)}
                style={[
                  styles.checkCircle,
                  { borderColor: colors.border },
                  task.status === 'complete' && { backgroundColor: colors.accent, borderColor: colors.accent },
                ]}>
                {activeTaskId === task.id ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : task.status === 'complete' ? (
                  <MaterialIcons name="check" size={18} color="#FFFFFF" />
                ) : null}
              </Pressable>

              <Pressable onPress={() => openEditModal(task)} style={styles.taskBody}>
                <View style={styles.taskTitleRow}>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.taskTitle,
                      { color: colors.text },
                      task.status === 'complete' && { color: colors.muted, textDecorationLine: 'line-through' },
                    ]}>
                    {task.title}
                  </Text>
                  <Text style={[styles.priority, priorityStyle(task.priority)]}>{task.priority}</Text>
                </View>
                <Text style={[styles.taskMeta, { color: colors.muted }]}>
                  {task.subject} - {task.dueDate}
                </Text>
                <View style={styles.taskTags}>
                  <View style={[styles.metaTag, { backgroundColor: colors.elevated }]}>
                    <MaterialIcons name="timer" size={14} color={colors.primary} />
                    <Text style={[styles.metaTagText, { color: colors.muted }]}>
                      {task.estimatedPomodoros} pomo{task.estimatedPomodoros === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <View style={[styles.statusTag, statusTagStyle(task.status)]}>
                    <Text style={[styles.statusText, statusTextStyle(task.status)]}>
                      {statusLabel(task.status)}
                    </Text>
                  </View>
                </View>
              </Pressable>

              <View style={styles.taskActions}>
                <Pressable onPress={() => openEditModal(task)} style={[styles.iconButton, { backgroundColor: colors.elevated }]}>
                  <MaterialIcons name="edit" size={20} color={colors.primary} />
                </Pressable>
                <Pressable
                  disabled={activeTaskId === task.id}
                  onPress={() => deleteTask(task.id)}
                  style={[styles.iconButton, { backgroundColor: colors.elevated }]}>
                  <MaterialIcons name="delete-outline" size={21} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          ))
        )}

        <Pressable onPress={openCreateModal} style={[styles.addButton, { backgroundColor: colors.primary }]}>
          <MaterialIcons name="add" size={22} color="#FFFFFF" />
          <Text style={styles.addButtonText}>New task</Text>
        </Pressable>
      </ScrollView>

      <Modal animationType="slide" transparent visible={isModalVisible} onRequestClose={closeModal}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{editingTaskId ? 'Edit task' : 'Add task'}</Text>
                <Text style={[styles.modalSubtitle, { color: colors.muted }]}>Synced to your StudyPulse account.</Text>
              </View>
              <Pressable onPress={closeModal} style={[styles.closeButton, { backgroundColor: colors.elevated }]}>
                <MaterialIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.inputLabel, { color: colors.muted }]}>Title</Text>
              <TextInput
                onChangeText={(title) => setForm((currentForm) => ({ ...currentForm, title }))}
                placeholder="Finish calculus problem set"
                placeholderTextColor={colors.muted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={form.title}
              />

              <Text style={[styles.inputLabel, { color: colors.muted }]}>Subject</Text>
              <TextInput
                onChangeText={(subject) => setForm((currentForm) => ({ ...currentForm, subject }))}
                placeholder="Mathematics"
                placeholderTextColor={colors.muted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={form.subject}
              />

              <Text style={[styles.inputLabel, { color: colors.muted }]}>Due date</Text>
              <TextInput
                onChangeText={(dueDate) => setForm((currentForm) => ({ ...currentForm, dueDate }))}
                placeholder="2026-05-15"
                placeholderTextColor={colors.muted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={form.dueDate}
              />

              <Text style={[styles.inputLabel, { color: colors.muted }]}>Priority</Text>
              <View style={styles.optionRow}>
                {priorityOptions.map((priority) => (
                  <Pressable
                    key={priority}
                    onPress={() => setForm((currentForm) => ({ ...currentForm, priority }))}
                    style={[
                      styles.optionChip,
                      { backgroundColor: colors.elevated, borderColor: colors.border },
                      form.priority === priority && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}>
                    <Text
                      style={[
                        styles.optionText,
                        { color: form.priority === priority ? '#FFFFFF' : colors.text },
                      ]}>
                      {priority}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.inputLabel, { color: colors.muted }]}>Status</Text>
              <View style={styles.optionRow}>
                {statusOptions.map((status) => (
                  <Pressable
                    key={status}
                    onPress={() => setForm((currentForm) => ({ ...currentForm, status }))}
                    style={[
                      styles.optionChip,
                      { backgroundColor: colors.elevated, borderColor: colors.border },
                      form.status === status && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}>
                    <Text
                      style={[
                        styles.optionText,
                        { color: form.status === status ? '#FFFFFF' : colors.text },
                      ]}>
                      {statusLabel(status)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.inputLabel, { color: colors.muted }]}>Estimated Pomodoros</Text>
              <View style={[styles.stepper, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Pressable onPress={() => updatePomodoroEstimate(-1)} style={[styles.stepperButton, { backgroundColor: colors.elevated }]}>
                  <MaterialIcons name="remove" size={22} color={colors.primary} />
                </Pressable>
                <Text style={[styles.stepperValue, { color: colors.text }]}>{form.estimatedPomodoros}</Text>
                <Pressable onPress={() => updatePomodoroEstimate(1)} style={[styles.stepperButton, { backgroundColor: colors.elevated }]}>
                  <MaterialIcons name="add" size={22} color={colors.primary} />
                </Pressable>
              </View>

              {formError ? <Text style={[styles.formErrorText, { color: colors.danger }]}>{formError}</Text> : null}

              <View style={styles.modalActions}>
                {editingTaskId ? (
                  <Pressable
                    disabled={activeTaskId === editingTaskId}
                    onPress={() => deleteTask(editingTaskId)}
                    style={[styles.deleteButton, { backgroundColor: colors.dangerSoft }]}>
                    <MaterialIcons name="delete-outline" size={20} color={colors.danger} />
                    <Text style={[styles.deleteButtonText, { color: colors.danger }]}>Delete</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  disabled={!canSave}
                  onPress={saveTask}
                  style={[styles.saveButton, { backgroundColor: canSave ? colors.primary : colors.muted }]}>
                  {isSaving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveButtonText}>
                      {editingTaskId ? 'Save task' : 'Add task'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function mapTaskRow(row: TaskRow): StudyTask {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    priority: row.priority,
    dueDate: row.due_date,
    estimatedPomodoros: row.estimated_pomodoros,
    status: row.status,
  };
}

function buildTaskPayload(
  form: TaskFormState,
  options: { includeDefaults: boolean; user_id: string },
): TaskMutationPayload {
  const payload: TaskMutationPayload = {
    user_id: options.user_id,
    subject: form.subject.trim(),
    title: form.title.trim(),
    priority: form.priority,
    status: form.status,
    due_date: form.dueDate.trim(),
    estimated_pomodoros: Math.max(1, form.estimatedPomodoros),
    completed_at: form.status === 'complete' ? new Date().toISOString() : null,
  };

  if (options.includeDefaults) {
    payload.subject_id = null;
    payload.description = '';
    payload.completed_pomodoros = 0;
  }

  return payload;
}

function priorityStyle(priority: TaskPriority) {
  if (priority === 'High') {
    return styles.highPriority;
  }

  if (priority === 'Medium') {
    return styles.mediumPriority;
  }

  return styles.lowPriority;
}

function statusLabel(status: TaskStatus) {
  if (status === 'in_progress') {
    return 'In progress';
  }

  if (status === 'complete') {
    return 'Complete';
  }

  return 'To do';
}

function statusTagStyle(status: TaskStatus) {
  if (status === 'complete') {
    return styles.statusComplete;
  }

  if (status === 'in_progress') {
    return styles.statusInProgress;
  }

  return styles.statusTodo;
}

function statusTextStyle(status: TaskStatus) {
  if (status === 'complete') {
    return styles.statusCompleteText;
  }

  if (status === 'in_progress') {
    return styles.statusInProgressText;
  }

  return styles.statusTodoText;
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
    gap: 14,
    justifyContent: 'space-between',
  },
  headerCopy: {
    flex: 1,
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
  headerButton: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  summaryCard: {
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
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
    marginTop: 18,
  },
  filterChip: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  activeChip: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  filterText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '800',
  },
  activeChipText: {
    color: '#FFFFFF',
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
    marginBottom: 12,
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
    marginBottom: 12,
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
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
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
  taskCard: {
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
    padding: 14,
  },
  checkCircle: {
    alignItems: 'center',
    borderColor: '#CBD5E1',
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    marginTop: 3,
    width: 28,
  },
  checkCircleDone: {
    backgroundColor: '#16A34A',
    borderColor: '#16A34A',
  },
  taskBody: {
    flex: 1,
  },
  taskTitleRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
  },
  taskTitle: {
    color: '#0F172A',
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  taskTitleDone: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  taskMeta: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  taskTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  metaTag: {
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  metaTagText: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '800',
  },
  statusTag: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
  },
  statusTodo: {
    backgroundColor: '#F1F5F9',
  },
  statusTodoText: {
    color: '#475569',
  },
  statusInProgress: {
    backgroundColor: '#FEF3C7',
  },
  statusInProgressText: {
    color: '#B45309',
  },
  statusComplete: {
    backgroundColor: '#DCFCE7',
  },
  statusCompleteText: {
    color: '#15803D',
  },
  taskActions: {
    gap: 8,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  priority: {
    fontSize: 12,
    fontWeight: '800',
  },
  highPriority: {
    color: '#DC2626',
  },
  mediumPriority: {
    color: '#DB2777',
  },
  lowPriority: {
    color: '#16A34A',
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 10,
    paddingVertical: 15,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    backgroundColor: 'rgba(15, 23, 42, 0.38)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    maxHeight: '92%',
    padding: 20,
  },
  modalHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#0F172A',
    fontSize: 24,
    fontWeight: '900',
  },
  modalSubtitle: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  closeButton: {
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  inputLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 8,
    marginTop: 12,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  optionChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  optionText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '900',
  },
  optionTextActive: {
    color: '#FFFFFF',
  },
  stepper: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  stepperButton: {
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  stepperValue: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '900',
    minWidth: 34,
    textAlign: 'center',
  },
  formErrorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
    paddingBottom: 12,
  },
  deleteButton: {
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  deleteButtonText: {
    color: '#DC2626',
    fontSize: 15,
    fontWeight: '900',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    flex: 1,
    minHeight: 52,
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#94A3B8',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});
