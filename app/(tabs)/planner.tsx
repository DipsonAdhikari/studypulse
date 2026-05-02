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

type PlannerSection = 'routine' | 'schedule' | 'timetable';
type RoutineCategory = 'exam' | 'health' | 'other' | 'personal' | 'study' | 'work';
type RepeatType = 'daily' | 'none' | 'weekly';
type ScheduleCategory = 'break' | 'exam' | 'health' | 'other' | 'personal' | 'study' | 'task' | 'work';
type ScheduleStatus = 'completed' | 'planned' | 'skipped';
type TimetableType = 'class' | 'lab' | 'other' | 'personal' | 'study' | 'work';

type RoutineRow = {
  category: RoutineCategory;
  days_of_week: string[] | null;
  description: string | null;
  end_time: string | null;
  id: string;
  is_active: boolean;
  repeat_type: RepeatType;
  start_time: string | null;
  title: string;
  user_id: string;
};

type RoutineCompletionRow = {
  id: string;
  routine_id: string;
};

type ScheduleBlockRow = {
  category: ScheduleCategory;
  description: string | null;
  end_time: string | null;
  id: string;
  linked_subject_id: string | null;
  linked_task_id: string | null;
  scheduled_date: string;
  start_time: string | null;
  status: ScheduleStatus;
  title: string;
  user_id: string;
};

type TimetableEntryRow = {
  day_of_week: string;
  end_time: string | null;
  id: string;
  location: string | null;
  start_time: string | null;
  subject_id: string | null;
  title: string;
  type: TimetableType;
  user_id: string;
};

type SubjectOption = {
  color: string;
  id: string;
  name: string;
};

type TaskOption = {
  id: string;
  title: string;
};

type RoutineForm = {
  category: RoutineCategory;
  days_of_week: string[];
  description: string;
  end_time: string;
  is_active: boolean;
  repeat_type: RepeatType;
  start_time: string;
  title: string;
};

type ScheduleForm = {
  category: ScheduleCategory;
  description: string;
  end_time: string;
  linked_subject_id: string | null;
  linked_task_id: string | null;
  scheduled_date: string;
  start_time: string;
  status: ScheduleStatus;
  title: string;
};

type TimetableForm = {
  day_of_week: string;
  end_time: string;
  location: string;
  start_time: string;
  subject_id: string | null;
  title: string;
  type: TimetableType;
};

const weekdayOptions = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const sectionOptions: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: PlannerSection }[] = [
  { icon: 'event-note', label: 'Schedule', value: 'schedule' },
  { icon: 'checklist', label: 'Routine', value: 'routine' },
  { icon: 'calendar-view-week', label: 'Timetable', value: 'timetable' },
];
const repeatOptions: RepeatType[] = ['none', 'daily', 'weekly'];
const routineCategories: RoutineCategory[] = ['study', 'personal', 'health', 'work', 'exam', 'other'];
const scheduleCategories: ScheduleCategory[] = ['study', 'task', 'work', 'personal', 'health', 'exam', 'break', 'other'];
const scheduleStatuses: ScheduleStatus[] = ['planned', 'completed', 'skipped'];
const timetableTypes: TimetableType[] = ['class', 'lab', 'study', 'work', 'personal', 'other'];
const routineColumns =
  'id,user_id,title,description,start_time,end_time,repeat_type,days_of_week,category,is_active';
const scheduleColumns =
  'id,user_id,title,description,scheduled_date,start_time,end_time,category,linked_subject_id,linked_task_id,status';
const timetableColumns = 'id,user_id,day_of_week,title,start_time,end_time,subject_id,location,type';

const todayKey = toDateKey(new Date());

const emptyRoutineForm: RoutineForm = {
  category: 'study',
  days_of_week: [weekdayOptions[new Date().getDay()]],
  description: '',
  end_time: '',
  is_active: true,
  repeat_type: 'daily',
  start_time: '',
  title: '',
};

const emptyScheduleForm: ScheduleForm = {
  category: 'study',
  description: '',
  end_time: '',
  linked_subject_id: null,
  linked_task_id: null,
  scheduled_date: todayKey,
  start_time: '',
  status: 'planned',
  title: '',
};

const emptyTimetableForm: TimetableForm = {
  day_of_week: weekdayOptions[new Date().getDay()],
  end_time: '',
  location: '',
  start_time: '',
  subject_id: null,
  title: '',
  type: 'class',
};

export default function PlannerScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [activeSection, setActiveSection] = useState<PlannerSection>('schedule');
  const [routines, setRoutines] = useState<RoutineRow[]>([]);
  const [routineCompletions, setRoutineCompletions] = useState<Set<string>>(new Set());
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlockRow[]>([]);
  const [timetableEntries, setTimetableEntries] = useState<TimetableEntryRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [tasks, setTasks] = useState<TaskOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [screenError, setScreenError] = useState('');
  const [formError, setFormError] = useState('');
  const [modalSection, setModalSection] = useState<PlannerSection | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [routineForm, setRoutineForm] = useState<RoutineForm>(emptyRoutineForm);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(emptyScheduleForm);
  const [timetableForm, setTimetableForm] = useState<TimetableForm>(emptyTimetableForm);

  const todaysRoutines = useMemo(
    () => routines.filter((routine) => routine.is_active && shouldShowToday(routine)),
    [routines],
  );
  const todaySchedule = useMemo(
    () => scheduleBlocks.filter((block) => block.scheduled_date === todayKey),
    [scheduleBlocks],
  );
  const tomorrowSchedule = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return scheduleBlocks.filter((block) => block.scheduled_date === toDateKey(tomorrow));
  }, [scheduleBlocks]);
  const upcomingSchedule = useMemo(
    () => scheduleBlocks.filter((block) => block.scheduled_date > todayKey).slice(0, 6),
    [scheduleBlocks],
  );
  const completedRoutineCount = todaysRoutines.filter((routine) => routineCompletions.has(routine.id)).length;

  const loadPlanner = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      setScreenError('Log in to load your planner.');
      return;
    }

    setIsLoading(true);
    setScreenError('');

    const [routinesResult, completionsResult, scheduleResult, timetableResult, subjectsResult, tasksResult] =
      await Promise.all([
        supabase
          .from('routines')
          .select(routineColumns)
          .eq('user_id', userId)
          .order('start_time', { ascending: true }),
        supabase
          .from('routine_completions')
          .select('id,routine_id')
          .eq('user_id', userId)
          .eq('completion_date', todayKey),
        supabase
          .from('schedule_blocks')
          .select(scheduleColumns)
          .eq('user_id', userId)
          .order('scheduled_date', { ascending: true })
          .order('start_time', { ascending: true }),
        supabase
          .from('timetable_entries')
          .select(timetableColumns)
          .eq('user_id', userId)
          .order('start_time', { ascending: true }),
        supabase.from('subjects').select('id,name,color').eq('user_id', userId).order('name', { ascending: true }),
        supabase
          .from('tasks')
          .select('id,title')
          .eq('user_id', userId)
          .neq('status', 'complete')
          .order('due_date', { ascending: true }),
      ]);

    const error =
      routinesResult.error ??
      completionsResult.error ??
      scheduleResult.error ??
      timetableResult.error ??
      subjectsResult.error ??
      tasksResult.error;

    setIsLoading(false);

    if (error) {
      setScreenError(`${error.message}. If this mentions a missing table or column, run supabase/planner.sql.`);
      return;
    }

    setRoutines((routinesResult.data ?? []) as RoutineRow[]);
    setRoutineCompletions(
      new Set(((completionsResult.data ?? []) as RoutineCompletionRow[]).map((completion) => completion.routine_id)),
    );
    setScheduleBlocks((scheduleResult.data ?? []) as ScheduleBlockRow[]);
    setTimetableEntries((timetableResult.data ?? []) as TimetableEntryRow[]);
    setSubjects((subjectsResult.data ?? []) as SubjectOption[]);
    setTasks((tasksResult.data ?? []) as TaskOption[]);
  }, [userId]);

  useEffect(() => {
    loadPlanner();
  }, [loadPlanner]);

  function openCreate(section: PlannerSection) {
    setEditingId(null);
    setFormError('');
    setRoutineForm({ ...emptyRoutineForm, days_of_week: [...emptyRoutineForm.days_of_week] });
    setScheduleForm({ ...emptyScheduleForm, scheduled_date: todayKey });
    setTimetableForm(emptyTimetableForm);
    setModalSection(section);
  }

  function openEditRoutine(routine: RoutineRow) {
    setEditingId(routine.id);
    setRoutineForm({
      category: routine.category,
      days_of_week: routine.days_of_week ?? [],
      description: routine.description ?? '',
      end_time: trimTime(routine.end_time),
      is_active: routine.is_active,
      repeat_type: routine.repeat_type,
      start_time: trimTime(routine.start_time),
      title: routine.title,
    });
    setFormError('');
    setModalSection('routine');
  }

  function openEditSchedule(block: ScheduleBlockRow) {
    setEditingId(block.id);
    setScheduleForm({
      category: block.category,
      description: block.description ?? '',
      end_time: trimTime(block.end_time),
      linked_subject_id: block.linked_subject_id,
      linked_task_id: block.linked_task_id,
      scheduled_date: block.scheduled_date,
      start_time: trimTime(block.start_time),
      status: block.status,
      title: block.title,
    });
    setFormError('');
    setModalSection('schedule');
  }

  function openEditTimetable(entry: TimetableEntryRow) {
    setEditingId(entry.id);
    setTimetableForm({
      day_of_week: entry.day_of_week,
      end_time: trimTime(entry.end_time),
      location: entry.location ?? '',
      start_time: trimTime(entry.start_time),
      subject_id: entry.subject_id,
      title: entry.title,
      type: entry.type,
    });
    setFormError('');
    setModalSection('timetable');
  }

  function closeModal() {
    if (isSaving) {
      return;
    }

    setModalSection(null);
    setEditingId(null);
    setFormError('');
  }

  async function saveRoutine() {
    if (!userId || !routineForm.title.trim()) {
      return;
    }

    setIsSaving(true);
    setFormError('');

    const payload = {
      category: routineForm.category,
      days_of_week: routineForm.days_of_week,
      description: routineForm.description.trim() || null,
      end_time: routineForm.end_time.trim() || null,
      is_active: routineForm.is_active,
      repeat_type: routineForm.repeat_type,
      start_time: routineForm.start_time.trim() || null,
      title: routineForm.title.trim(),
      user_id: userId,
    };

    const request = editingId
      ? supabase.from('routines').update(payload).eq('id', editingId).eq('user_id', userId)
      : supabase.from('routines').insert(payload);
    const { data, error } = await request.select(routineColumns).single();

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    const savedRoutine = data as RoutineRow;
    setRoutines((current) =>
      editingId ? current.map((routine) => (routine.id === editingId ? savedRoutine : routine)) : [...current, savedRoutine],
    );
    closeModal();
  }

  async function saveSchedule() {
    if (!userId || !scheduleForm.title.trim()) {
      return;
    }

    setIsSaving(true);
    setFormError('');

    const payload = {
      category: scheduleForm.category,
      description: scheduleForm.description.trim() || null,
      end_time: scheduleForm.end_time.trim() || null,
      linked_subject_id: scheduleForm.linked_subject_id,
      linked_task_id: scheduleForm.linked_task_id,
      scheduled_date: scheduleForm.scheduled_date.trim() || todayKey,
      start_time: scheduleForm.start_time.trim() || null,
      status: scheduleForm.status,
      title: scheduleForm.title.trim(),
      user_id: userId,
    };

    const request = editingId
      ? supabase.from('schedule_blocks').update(payload).eq('id', editingId).eq('user_id', userId)
      : supabase.from('schedule_blocks').insert(payload);
    const { data, error } = await request.select(scheduleColumns).single();

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    const savedBlock = data as ScheduleBlockRow;
    setScheduleBlocks((current) =>
      sortScheduleBlocks(
        editingId ? current.map((block) => (block.id === editingId ? savedBlock : block)) : [...current, savedBlock],
      ),
    );
    closeModal();
  }

  async function saveTimetable() {
    if (!userId || !timetableForm.title.trim()) {
      return;
    }

    setIsSaving(true);
    setFormError('');

    const payload = {
      day_of_week: timetableForm.day_of_week,
      end_time: timetableForm.end_time.trim() || null,
      location: timetableForm.location.trim() || null,
      start_time: timetableForm.start_time.trim() || null,
      subject_id: timetableForm.subject_id,
      title: timetableForm.title.trim(),
      type: timetableForm.type,
      user_id: userId,
    };

    const request = editingId
      ? supabase.from('timetable_entries').update(payload).eq('id', editingId).eq('user_id', userId)
      : supabase.from('timetable_entries').insert(payload);
    const { data, error } = await request.select(timetableColumns).single();

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    const savedEntry = data as TimetableEntryRow;
    setTimetableEntries((current) =>
      editingId ? current.map((entry) => (entry.id === editingId ? savedEntry : entry)) : [...current, savedEntry],
    );
    closeModal();
  }

  async function deleteItem(section: PlannerSection, itemId: string) {
    if (!userId) {
      return;
    }

    setActiveItemId(itemId);
    setScreenError('');

    const table =
      section === 'routine' ? 'routines' : section === 'schedule' ? 'schedule_blocks' : 'timetable_entries';
    const { error } = await supabase.from(table).delete().eq('id', itemId).eq('user_id', userId);

    setActiveItemId(null);

    if (error) {
      setScreenError(error.message);
      return;
    }

    if (section === 'routine') {
      setRoutines((current) => current.filter((routine) => routine.id !== itemId));
      setRoutineCompletions((current) => {
        const next = new Set(current);
        next.delete(itemId);
        return next;
      });
    }

    if (section === 'schedule') {
      setScheduleBlocks((current) => current.filter((block) => block.id !== itemId));
    }

    if (section === 'timetable') {
      setTimetableEntries((current) => current.filter((entry) => entry.id !== itemId));
    }

    if (editingId === itemId) {
      closeModal();
    }
  }

  async function toggleRoutineComplete(routineId: string) {
    if (!userId) {
      return;
    }

    setActiveItemId(routineId);
    setScreenError('');

    if (routineCompletions.has(routineId)) {
      const { error } = await supabase
        .from('routine_completions')
        .delete()
        .eq('routine_id', routineId)
        .eq('user_id', userId)
        .eq('completion_date', todayKey);

      setActiveItemId(null);

      if (error) {
        setScreenError(error.message);
        return;
      }

      setRoutineCompletions((current) => {
        const next = new Set(current);
        next.delete(routineId);
        return next;
      });
      return;
    }

    const { error } = await supabase.from('routine_completions').insert({
      completion_date: todayKey,
      routine_id: routineId,
      user_id: userId,
    });

    setActiveItemId(null);

    if (error) {
      setScreenError(error.message);
      return;
    }

    setRoutineCompletions((current) => new Set(current).add(routineId));
  }

  async function updateScheduleStatus(block: ScheduleBlockRow, status: ScheduleStatus) {
    if (!userId) {
      return;
    }

    setActiveItemId(block.id);
    setScreenError('');

    const { data, error } = await supabase
      .from('schedule_blocks')
      .update({ status })
      .eq('id', block.id)
      .eq('user_id', userId)
      .select(scheduleColumns)
      .single();

    setActiveItemId(null);

    if (error) {
      setScreenError(error.message);
      return;
    }

    setScheduleBlocks((current) =>
      current.map((item) => (item.id === block.id ? (data as ScheduleBlockRow) : item)),
    );
  }

  function toggleWeekday(day: string) {
    setRoutineForm((current) => ({
      ...current,
      days_of_week: current.days_of_week.includes(day)
        ? current.days_of_week.filter((item) => item !== day)
        : [...current.days_of_week, day],
    }));
  }

  function renderActiveSection() {
    if (isLoading) {
      return (
        <View style={[styles.card, styles.loadingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.muted }]}>Loading planner...</Text>
        </View>
      );
    }

    if (activeSection === 'routine') {
      return (
        <>
          <SummaryCard
            icon="checklist"
            label="Routine complete today"
            value={`${completedRoutineCount}/${todaysRoutines.length}`}
          />
          {todaysRoutines.length === 0 ? (
            <EmptyState
              icon="event-available"
              title="No routine for today"
              text="Add a daily or weekly item to build a steady student rhythm."
            />
          ) : (
            todaysRoutines.map((routine) => (
              <View key={routine.id} style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Pressable
                  disabled={activeItemId === routine.id}
                  onPress={() => toggleRoutineComplete(routine.id)}
                  style={[
                    styles.checkButton,
                    {
                      backgroundColor: routineCompletions.has(routine.id) ? colors.accent : 'transparent',
                      borderColor: routineCompletions.has(routine.id) ? colors.accent : colors.border,
                    },
                  ]}>
                  {activeItemId === routine.id ? (
                    <ActivityIndicator color={colors.primary} size="small" />
                  ) : routineCompletions.has(routine.id) ? (
                    <MaterialIcons name="check" size={17} color="#FFFFFF" />
                  ) : null}
                </Pressable>
                <Pressable onPress={() => openEditRoutine(routine)} style={styles.itemCopy}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>{routine.title}</Text>
                  <Text style={[styles.itemMeta, { color: colors.muted }]}>
                    {formatTimeRange(routine.start_time, routine.end_time)} · {routine.category}
                  </Text>
                  {routine.description ? <Text style={[styles.itemText, { color: colors.muted }]}>{routine.description}</Text> : null}
                </Pressable>
                <Pressable onPress={() => deleteItem('routine', routine.id)} style={styles.iconOnly}>
                  <MaterialIcons name="delete-outline" size={21} color={colors.danger} />
                </Pressable>
              </View>
            ))
          )}
        </>
      );
    }

    if (activeSection === 'timetable') {
      return (
        <>
          {timetableEntries.length === 0 ? (
            <EmptyState
              icon="calendar-view-week"
              title="No timetable entries"
              text="Add classes, labs, study blocks, or regular weekly commitments."
            />
          ) : (
            weekdayOptions.map((day) => {
              const entries = timetableEntries.filter((entry) => entry.day_of_week === day);

              return (
                <View key={day} style={styles.dayGroup}>
                  <Text style={[styles.dayTitle, { color: colors.text }]}>{day}</Text>
                  {entries.length === 0 ? (
                    <Text style={[styles.dayEmpty, { color: colors.muted }]}>No entries</Text>
                  ) : (
                    entries.map((entry) => (
                      <View
                        key={entry.id}
                        style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.typeBadge, { backgroundColor: colors.primarySoft }]}>
                          <MaterialIcons name="school" size={18} color={colors.primary} />
                        </View>
                        <Pressable onPress={() => openEditTimetable(entry)} style={styles.itemCopy}>
                          <Text style={[styles.itemTitle, { color: colors.text }]}>{entry.title}</Text>
                          <Text style={[styles.itemMeta, { color: colors.muted }]}>
                            {formatTimeRange(entry.start_time, entry.end_time)} · {entry.type}
                            {entry.location ? ` · ${entry.location}` : ''}
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => deleteItem('timetable', entry.id)} style={styles.iconOnly}>
                          <MaterialIcons name="delete-outline" size={21} color={colors.danger} />
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              );
            })
          )}
        </>
      );
    }

    return (
      <>
        <ScheduleGroup
          blocks={todaySchedule}
          emptyText="No blocks planned for today."
          onDelete={(id) => deleteItem('schedule', id)}
          onEdit={openEditSchedule}
          onStatus={updateScheduleStatus}
          title="Today"
        />
        <ScheduleGroup
          blocks={tomorrowSchedule}
          emptyText="Tomorrow is open."
          onDelete={(id) => deleteItem('schedule', id)}
          onEdit={openEditSchedule}
          onStatus={updateScheduleStatus}
          title="Tomorrow"
        />
        <ScheduleGroup
          blocks={upcomingSchedule}
          emptyText="No upcoming blocks yet."
          onDelete={(id) => deleteItem('schedule', id)}
          onEdit={openEditSchedule}
          onStatus={updateScheduleStatus}
          title="Upcoming"
        />
      </>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>Planner</Text>
            <Text style={[styles.title, { color: colors.text }]}>Plan the day, then work the plan.</Text>
          </View>
          <Pressable onPress={() => openCreate(activeSection)} style={[styles.addButton, { backgroundColor: colors.primary }]}>
            <MaterialIcons name="add" size={24} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={[styles.segmented, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
          {sectionOptions.map((section) => {
            const active = activeSection === section.value;

            return (
              <Pressable
                key={section.value}
                onPress={() => setActiveSection(section.value)}
                style={[styles.segment, { backgroundColor: active ? colors.card : 'transparent' }]}>
                <MaterialIcons name={section.icon} size={18} color={active ? colors.primary : colors.muted} />
                <Text style={[styles.segmentText, { color: active ? colors.text : colors.muted }]}>{section.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {screenError ? (
          <View style={[styles.feedbackCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <MaterialIcons name="error-outline" size={20} color={colors.danger} />
            <Text style={[styles.feedbackText, { color: colors.danger }]}>{screenError}</Text>
            <Pressable onPress={loadPlanner}>
              <Text style={[styles.retryText, { color: colors.danger }]}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {renderActiveSection()}
      </ScrollView>

      <Modal animationType="slide" transparent visible={modalSection !== null} onRequestClose={closeModal}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {editingId ? 'Edit' : 'Add'} {modalSection}
                </Text>
                <Text style={[styles.modalSubtitle, { color: colors.muted }]}>Keep it simple and actionable.</Text>
              </View>
              <Pressable onPress={closeModal} style={[styles.closeButton, { backgroundColor: colors.elevated }]}>
                <MaterialIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {modalSection === 'routine' ? (
                <>
                  <InputField label="Title" onChangeText={(title) => setRoutineForm((current) => ({ ...current, title }))} value={routineForm.title} />
                  <InputField
                    label="Description"
                    onChangeText={(description) => setRoutineForm((current) => ({ ...current, description }))}
                    value={routineForm.description}
                  />
                  <View style={styles.twoColumn}>
                    <InputField label="Start" onChangeText={(start_time) => setRoutineForm((current) => ({ ...current, start_time }))} placeholder="07:00" value={routineForm.start_time} />
                    <InputField label="End" onChangeText={(end_time) => setRoutineForm((current) => ({ ...current, end_time }))} placeholder="08:00" value={routineForm.end_time} />
                  </View>
                  <ChipGroup
                    label="Repeat"
                    options={repeatOptions}
                    selected={routineForm.repeat_type}
                    onSelect={(repeat_type) => setRoutineForm((current) => ({ ...current, repeat_type }))}
                  />
                  <Text style={[styles.inputLabel, { color: colors.muted }]}>Days</Text>
                  <View style={styles.chipRow}>
                    {weekdayOptions.map((day) => (
                      <Chip key={day} active={routineForm.days_of_week.includes(day)} label={day} onPress={() => toggleWeekday(day)} />
                    ))}
                  </View>
                  <ChipGroup
                    label="Category"
                    options={routineCategories}
                    selected={routineForm.category}
                    onSelect={(category) => setRoutineForm((current) => ({ ...current, category }))}
                  />
                  <Pressable
                    onPress={() => setRoutineForm((current) => ({ ...current, is_active: !current.is_active }))}
                    style={[styles.toggleRow, { backgroundColor: colors.elevated }]}>
                    <Text style={[styles.toggleText, { color: colors.text }]}>Active routine</Text>
                    <MaterialIcons
                      name={routineForm.is_active ? 'toggle-on' : 'toggle-off'}
                      size={34}
                      color={routineForm.is_active ? colors.accent : colors.muted}
                    />
                  </Pressable>
                </>
              ) : null}

              {modalSection === 'schedule' ? (
                <>
                  <InputField label="Title" onChangeText={(title) => setScheduleForm((current) => ({ ...current, title }))} value={scheduleForm.title} />
                  <InputField
                    label="Description"
                    onChangeText={(description) => setScheduleForm((current) => ({ ...current, description }))}
                    value={scheduleForm.description}
                  />
                  <InputField
                    label="Date"
                    onChangeText={(scheduled_date) => setScheduleForm((current) => ({ ...current, scheduled_date }))}
                    placeholder="2026-05-02"
                    value={scheduleForm.scheduled_date}
                  />
                  <View style={styles.twoColumn}>
                    <InputField label="Start" onChangeText={(start_time) => setScheduleForm((current) => ({ ...current, start_time }))} placeholder="09:00" value={scheduleForm.start_time} />
                    <InputField label="End" onChangeText={(end_time) => setScheduleForm((current) => ({ ...current, end_time }))} placeholder="10:30" value={scheduleForm.end_time} />
                  </View>
                  <ChipGroup
                    label="Category"
                    options={scheduleCategories}
                    selected={scheduleForm.category}
                    onSelect={(category) => setScheduleForm((current) => ({ ...current, category }))}
                  />
                  <ChipGroup
                    label="Status"
                    options={scheduleStatuses}
                    selected={scheduleForm.status}
                    onSelect={(status) => setScheduleForm((current) => ({ ...current, status }))}
                  />
                  <OptionPicker
                    label="Linked subject"
                    options={subjects.map((subject) => ({ id: subject.id, label: subject.name }))}
                    selectedId={scheduleForm.linked_subject_id}
                    onSelect={(linked_subject_id) => setScheduleForm((current) => ({ ...current, linked_subject_id }))}
                  />
                  <OptionPicker
                    label="Linked task"
                    options={tasks.map((task) => ({ id: task.id, label: task.title }))}
                    selectedId={scheduleForm.linked_task_id}
                    onSelect={(linked_task_id) => setScheduleForm((current) => ({ ...current, linked_task_id }))}
                  />
                </>
              ) : null}

              {modalSection === 'timetable' ? (
                <>
                  <InputField label="Title" onChangeText={(title) => setTimetableForm((current) => ({ ...current, title }))} value={timetableForm.title} />
                  <ChipGroup
                    label="Day"
                    options={weekdayOptions}
                    selected={timetableForm.day_of_week}
                    onSelect={(day_of_week) => setTimetableForm((current) => ({ ...current, day_of_week }))}
                  />
                  <View style={styles.twoColumn}>
                    <InputField label="Start" onChangeText={(start_time) => setTimetableForm((current) => ({ ...current, start_time }))} placeholder="08:00" value={timetableForm.start_time} />
                    <InputField label="End" onChangeText={(end_time) => setTimetableForm((current) => ({ ...current, end_time }))} placeholder="09:30" value={timetableForm.end_time} />
                  </View>
                  <InputField
                    label="Location"
                    onChangeText={(location) => setTimetableForm((current) => ({ ...current, location }))}
                    placeholder="Room 204"
                    value={timetableForm.location}
                  />
                  <ChipGroup
                    label="Type"
                    options={timetableTypes}
                    selected={timetableForm.type}
                    onSelect={(type) => setTimetableForm((current) => ({ ...current, type }))}
                  />
                  <OptionPicker
                    label="Subject"
                    options={subjects.map((subject) => ({ id: subject.id, label: subject.name }))}
                    selectedId={timetableForm.subject_id}
                    onSelect={(subject_id) => setTimetableForm((current) => ({ ...current, subject_id }))}
                  />
                </>
              ) : null}

              {formError ? <Text style={[styles.formError, { color: colors.danger }]}>{formError}</Text> : null}

              <View style={styles.modalActions}>
                {editingId && modalSection ? (
                  <Pressable
                    onPress={() => deleteItem(modalSection, editingId)}
                    style={[styles.deleteButton, { backgroundColor: colors.dangerSoft }]}>
                    <Text style={[styles.deleteButtonText, { color: colors.danger }]}>Delete</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  disabled={isSaving}
                  onPress={() => {
                    if (modalSection === 'routine') {
                      saveRoutine();
                    } else if (modalSection === 'schedule') {
                      saveSchedule();
                    } else if (modalSection === 'timetable') {
                      saveTimetable();
                    }
                  }}
                  style={[styles.saveButton, { backgroundColor: isSaving ? colors.muted : colors.primary }]}>
                  {isSaving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>Save</Text>}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function ScheduleGroup({
  blocks,
  emptyText,
  onDelete,
  onEdit,
  onStatus,
  title,
}: {
  blocks: ScheduleBlockRow[];
  emptyText: string;
  onDelete: (id: string) => void;
  onEdit: (block: ScheduleBlockRow) => void;
  onStatus: (block: ScheduleBlockRow, status: ScheduleStatus) => void;
  title: string;
}) {
  const { colors } = usePreferences();

  return (
    <View style={styles.scheduleGroup}>
      <Text style={[styles.groupTitle, { color: colors.text }]}>{title}</Text>
      {blocks.length === 0 ? (
        <View style={[styles.smallEmpty, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.smallEmptyText, { color: colors.muted }]}>{emptyText}</Text>
        </View>
      ) : (
        blocks.map((block) => (
          <View key={block.id} style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.typeBadge, { backgroundColor: statusColor(block.status, colors) }]}>
              <MaterialIcons name={statusIcon(block.status)} size={18} color="#FFFFFF" />
            </View>
            <Pressable onPress={() => onEdit(block)} style={styles.itemCopy}>
              <Text style={[styles.itemTitle, { color: colors.text }]}>{block.title}</Text>
              <Text style={[styles.itemMeta, { color: colors.muted }]}>
                {block.scheduled_date} · {formatTimeRange(block.start_time, block.end_time)} · {block.category}
              </Text>
              {block.description ? <Text style={[styles.itemText, { color: colors.muted }]}>{block.description}</Text> : null}
              <View style={styles.statusRow}>
                {scheduleStatuses.map((status) => (
                  <Pressable key={status} onPress={() => onStatus(block, status)}>
                    <Text style={[styles.statusText, { color: block.status === status ? colors.primary : colors.muted }]}>
                      {status}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
            <Pressable onPress={() => onDelete(block.id)} style={styles.iconOnly}>
              <MaterialIcons name="delete-outline" size={21} color={colors.danger} />
            </Pressable>
          </View>
        ))
      )}
    </View>
  );
}

function SummaryCard({ icon, label, value }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string }) {
  const { colors } = usePreferences();

  return (
    <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.typeBadge, { backgroundColor: colors.primarySoft }]}>
        <MaterialIcons name={icon} size={20} color={colors.primary} />
      </View>
      <View>
        <Text style={[styles.summaryValue, { color: colors.text }]}>{value}</Text>
        <Text style={[styles.summaryLabel, { color: colors.muted }]}>{label}</Text>
      </View>
    </View>
  );
}

function EmptyState({ icon, text, title }: { icon: keyof typeof MaterialIcons.glyphMap; text: string; title: string }) {
  const { colors } = usePreferences();

  return (
    <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <MaterialIcons name={icon} size={30} color={colors.muted} />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyText, { color: colors.muted }]}>{text}</Text>
    </View>
  );
}

function InputField({
  label,
  onChangeText,
  placeholder,
  value,
}: {
  label: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  const { colors } = usePreferences();

  return (
    <View style={styles.field}>
      <Text style={[styles.inputLabel, { color: colors.muted }]}>{label}</Text>
      <TextInput
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
        value={value}
      />
    </View>
  );
}

function ChipGroup<T extends string>({
  label,
  onSelect,
  options,
  selected,
}: {
  label: string;
  onSelect: (value: T) => void;
  options: T[];
  selected: T;
}) {
  const { colors } = usePreferences();

  return (
    <>
      <Text style={[styles.inputLabel, { color: colors.muted }]}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map((option) => (
          <Chip key={option} active={selected === option} label={option} onPress={() => onSelect(option)} />
        ))}
      </View>
    </>
  );
}

function Chip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  const { colors } = usePreferences();

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.elevated,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}>
      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function OptionPicker({
  label,
  onSelect,
  options,
  selectedId,
}: {
  label: string;
  onSelect: (id: string | null) => void;
  options: { id: string; label: string }[];
  selectedId: string | null;
}) {
  const { colors } = usePreferences();

  return (
    <>
      <Text style={[styles.inputLabel, { color: colors.muted }]}>{label}</Text>
      <View style={styles.chipRow}>
        <Chip active={selectedId === null} label="None" onPress={() => onSelect(null)} />
        {options.map((option) => (
          <Chip key={option.id} active={selectedId === option.id} label={option.label} onPress={() => onSelect(option.id)} />
        ))}
      </View>
    </>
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

function sortScheduleBlocks(blocks: ScheduleBlockRow[]) {
  return [...blocks].sort((first, second) => {
    const dateCompare = first.scheduled_date.localeCompare(second.scheduled_date);
    return dateCompare === 0 ? trimTime(first.start_time).localeCompare(trimTime(second.start_time)) : dateCompare;
  });
}

function statusIcon(status: ScheduleStatus): keyof typeof MaterialIcons.glyphMap {
  if (status === 'completed') {
    return 'check';
  }

  if (status === 'skipped') {
    return 'remove';
  }

  return 'event';
}

function statusColor(status: ScheduleStatus, colors: ReturnType<typeof usePreferences>['colors']) {
  if (status === 'completed') {
    return colors.accent;
  }

  if (status === 'skipped') {
    return colors.warning;
  }

  return colors.primary;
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
    marginBottom: 18,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 34,
    maxWidth: 280,
  },
  addButton: {
    alignItems: 'center',
    borderRadius: 18,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  segmented: {
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    marginBottom: 16,
    padding: 4,
  },
  segment: {
    alignItems: 'center',
    borderRadius: 16,
    flex: 1,
    gap: 5,
    justifyContent: 'center',
    minHeight: 58,
    paddingVertical: 8,
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '900',
  },
  feedbackCard: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
    padding: 12,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '900',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  loadingCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
  },
  summaryCard: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    padding: 16,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '900',
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  emptyCard: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    padding: 28,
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
  scheduleGroup: {
    marginBottom: 16,
  },
  groupTitle: {
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 10,
  },
  smallEmpty: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  smallEmptyText: {
    fontSize: 13,
    fontWeight: '800',
  },
  dayGroup: {
    marginBottom: 18,
  },
  dayTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 8,
  },
  dayEmpty: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 6,
  },
  itemCard: {
    alignItems: 'flex-start',
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
    padding: 14,
  },
  itemCopy: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  itemMeta: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
    textTransform: 'capitalize',
  },
  itemText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  iconOnly: {
    padding: 3,
  },
  checkButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    marginTop: 3,
    width: 28,
  },
  typeBadge: {
    alignItems: 'center',
    borderRadius: 16,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  modalOverlay: {
    backgroundColor: 'rgba(9, 9, 11, 0.62)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    padding: 20,
  },
  modalHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  modalSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  closeButton: {
    alignItems: 'center',
    borderRadius: 16,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  field: {
    flex: 1,
    marginBottom: 10,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 7,
    marginTop: 8,
    textTransform: 'uppercase',
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    fontSize: 15,
    fontWeight: '800',
    minHeight: 48,
    paddingHorizontal: 13,
  },
  twoColumn: {
    flexDirection: 'row',
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 12,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  toggleRow: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    padding: 12,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '900',
  },
  formError: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingBottom: 12,
  },
  deleteButton: {
    alignItems: 'center',
    borderRadius: 16,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: '900',
  },
  saveButton: {
    alignItems: 'center',
    borderRadius: 16,
    flex: 1,
    justifyContent: 'center',
    minHeight: 52,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});
