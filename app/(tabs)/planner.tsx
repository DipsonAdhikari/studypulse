import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ProgressRing } from '@/components/ui/progress-ring';
import {
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  EmptyState,
  IconButton,
  LoadingState,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { AppColors, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { confirmAction } from '@/lib/confirm';
import {
  addDays,
  formatRelativeDate,
  formatTimeRange,
  isValidDateKey,
  normalizeTime,
  toDateKey,
  todayKey,
  trimTime,
  weekdayLabels,
} from '@/lib/date';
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

type SubjectOption = { color: string; id: string; name: string };
type TaskOption = { id: string; title: string };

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

const NONE = '__none__';
const STRIP_DAYS = 14;
const weekOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const routineColumns = 'id,user_id,title,description,start_time,end_time,repeat_type,days_of_week,category,is_active';
const scheduleColumns =
  'id,user_id,title,description,scheduled_date,start_time,end_time,category,linked_subject_id,linked_task_id,status';
const timetableColumns = 'id,user_id,day_of_week,title,start_time,end_time,subject_id,location,type';

const categoryColors: Record<string, string> = {
  break: '#CA8A04',
  class: '#4F46E5',
  exam: '#EA580C',
  health: '#16A34A',
  lab: '#0891B2',
  other: '#64748B',
  personal: '#DB2777',
  study: '#7C3AED',
  task: '#2563EB',
  work: '#0D9488',
};

const repeatLabels: Record<RepeatType, string> = {
  daily: 'Every day',
  none: 'No repeat',
  weekly: 'Specific days',
};

const sheetTitles: Record<PlannerSection, string> = {
  routine: 'routine',
  schedule: 'block',
  timetable: 'class',
};

const toOptions = <T extends string>(values: T[]) =>
  values.map((value) => ({ dotColor: categoryColors[value], label: capitalize(value), value }));

function todayLabel() {
  return weekdayLabels[new Date().getDay()];
}

export default function PlannerScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [activeSection, setActiveSection] = useState<PlannerSection>('schedule');
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedDay, setSelectedDay] = useState(todayLabel);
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
  const [sheetSection, setSheetSection] = useState<PlannerSection | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [routineForm, setRoutineForm] = useState<RoutineForm>(emptyRoutineForm);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(() => emptyScheduleForm(todayKey()));
  const [timetableForm, setTimetableForm] = useState<TimetableForm>(() => emptyTimetableForm(todayLabel()));

  const subjectById = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects]);
  const stripDates = useMemo(
    () => Array.from({ length: STRIP_DAYS }, (_, index) => toDateKey(addDays(new Date(), index))),
    [],
  );
  const blocksByDate = useMemo(() => {
    const map = new Map<string, ScheduleBlockRow[]>();
    scheduleBlocks.forEach((block) => map.set(block.scheduled_date, [...(map.get(block.scheduled_date) ?? []), block]));
    return map;
  }, [scheduleBlocks]);
  const selectedBlocks = blocksByDate.get(selectedDate) ?? [];
  const laterBlocks = scheduleBlocks.filter((block) => block.scheduled_date > stripDates[stripDates.length - 1]).slice(0, 5);
  const todaysRoutines = routines.filter((routine) => routine.is_active && shouldShowToday(routine));
  const otherRoutines = routines.filter((routine) => !todaysRoutines.includes(routine));
  const completedRoutineCount = todaysRoutines.filter((routine) => routineCompletions.has(routine.id)).length;
  const dayEntries = timetableEntries.filter((entry) => entry.day_of_week === selectedDay);

  const loadPlanner = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) {
        setIsLoading(false);
        setScreenError('Log in to load your planner.');
        return;
      }

      if (!options?.silent) {
        setIsLoading(true);
      }

      setScreenError('');
      const today = todayKey();

      const [routinesResult, completionsResult, scheduleResult, timetableResult, subjectsResult, tasksResult] =
        await Promise.all([
          supabase.from('routines').select(routineColumns).eq('user_id', userId).order('start_time', { ascending: true }),
          supabase.from('routine_completions').select('routine_id').eq('user_id', userId).eq('completion_date', today),
          supabase
            .from('schedule_blocks')
            .select(scheduleColumns)
            .eq('user_id', userId)
            .gte('scheduled_date', today)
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
      setRoutineCompletions(new Set((completionsResult.data ?? []).map((row) => row.routine_id as string)));
      setScheduleBlocks((scheduleResult.data ?? []) as ScheduleBlockRow[]);
      setTimetableEntries((timetableResult.data ?? []) as TimetableEntryRow[]);
      setSubjects((subjectsResult.data ?? []) as SubjectOption[]);
      setTasks((tasksResult.data ?? []) as TaskOption[]);
    },
    [userId],
  );

  useFocusRefresh(loadPlanner);

  /* ---------- Sheet ---------- */

  function openCreate(section: PlannerSection) {
    setEditingId(null);
    setFormError('');
    setRoutineForm(emptyRoutineForm());
    setScheduleForm(emptyScheduleForm(selectedDate));
    setTimetableForm(emptyTimetableForm(selectedDay));
    setSheetSection(section);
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
    setSheetSection('routine');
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
    setSheetSection('schedule');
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
    setSheetSection('timetable');
  }

  function closeSheet() {
    if (isSaving) {
      return;
    }

    setSheetSection(null);
    setEditingId(null);
    setFormError('');
  }

  /** Validates optional start/end times. Returns normalized values or an error message. */
  function parseTimes(start: string, end: string) {
    const startTime = start.trim() ? normalizeTime(start) : null;
    const endTime = end.trim() ? normalizeTime(end) : null;

    if ((start.trim() && !startTime) || (end.trim() && !endTime)) {
      return { error: 'Times must look like 09:00 (24-hour clock).' };
    }

    if (startTime && endTime && endTime <= startTime) {
      return { error: 'End time must be after the start time.' };
    }

    return { endTime, startTime };
  }

  async function saveRoutine() {
    if (!userId) {
      return;
    }

    const times = parseTimes(routineForm.start_time, routineForm.end_time);

    if (!routineForm.title.trim()) {
      setFormError('Give the routine a title.');
      return;
    }

    if ('error' in times) {
      setFormError(times.error ?? '');
      return;
    }

    if (routineForm.repeat_type === 'weekly' && routineForm.days_of_week.length === 0) {
      setFormError('Pick at least one day for a weekly routine.');
      return;
    }

    const payload = {
      category: routineForm.category,
      days_of_week: routineForm.repeat_type === 'weekly' ? routineForm.days_of_week : [],
      description: routineForm.description.trim() || null,
      end_time: times.endTime,
      is_active: routineForm.is_active,
      repeat_type: routineForm.repeat_type,
      start_time: times.startTime,
      title: routineForm.title.trim(),
      user_id: userId,
    };

    await persist(
      editingId
        ? supabase.from('routines').update(payload).eq('id', editingId).eq('user_id', userId).select(routineColumns).single()
        : supabase.from('routines').insert(payload).select(routineColumns).single(),
      (saved: RoutineRow) =>
        setRoutines((current) =>
          sortByTime(editingId ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved]),
        ),
    );
  }

  async function saveSchedule() {
    if (!userId) {
      return;
    }

    const times = parseTimes(scheduleForm.start_time, scheduleForm.end_time);

    if (!scheduleForm.title.trim()) {
      setFormError('Give the block a title.');
      return;
    }

    if (!isValidDateKey(scheduleForm.scheduled_date.trim())) {
      setFormError('Dates must look like 2026-05-02.');
      return;
    }

    if ('error' in times) {
      setFormError(times.error ?? '');
      return;
    }

    const payload = {
      category: scheduleForm.category,
      description: scheduleForm.description.trim() || null,
      end_time: times.endTime,
      linked_subject_id: scheduleForm.linked_subject_id,
      linked_task_id: scheduleForm.linked_task_id,
      scheduled_date: scheduleForm.scheduled_date.trim(),
      start_time: times.startTime,
      status: scheduleForm.status,
      title: scheduleForm.title.trim(),
      user_id: userId,
    };

    await persist(
      editingId
        ? supabase
            .from('schedule_blocks')
            .update(payload)
            .eq('id', editingId)
            .eq('user_id', userId)
            .select(scheduleColumns)
            .single()
        : supabase.from('schedule_blocks').insert(payload).select(scheduleColumns).single(),
      (saved: ScheduleBlockRow) => {
        setScheduleBlocks((current) =>
          sortSchedule(editingId ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved]),
        );
        setSelectedDate(saved.scheduled_date);
      },
    );
  }

  async function saveTimetable() {
    if (!userId) {
      return;
    }

    const times = parseTimes(timetableForm.start_time, timetableForm.end_time);

    if (!timetableForm.title.trim()) {
      setFormError('Give the class a title.');
      return;
    }

    if ('error' in times) {
      setFormError(times.error ?? '');
      return;
    }

    const payload = {
      day_of_week: timetableForm.day_of_week,
      end_time: times.endTime,
      location: timetableForm.location.trim() || null,
      start_time: times.startTime,
      subject_id: timetableForm.subject_id,
      title: timetableForm.title.trim(),
      type: timetableForm.type,
      user_id: userId,
    };

    await persist(
      editingId
        ? supabase
            .from('timetable_entries')
            .update(payload)
            .eq('id', editingId)
            .eq('user_id', userId)
            .select(timetableColumns)
            .single()
        : supabase.from('timetable_entries').insert(payload).select(timetableColumns).single(),
      (saved: TimetableEntryRow) => {
        setTimetableEntries((current) =>
          sortByTime(editingId ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved]),
        );
        setSelectedDay(saved.day_of_week);
      },
    );
  }

  async function persist<T>(
    request: PromiseLike<{ data: unknown; error: { message: string } | null }>,
    onSaved: (saved: T) => void,
  ) {
    setIsSaving(true);
    setFormError('');
    const { data, error } = await request;
    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    onSaved(data as T);
    setSheetSection(null);
    setEditingId(null);
  }

  async function deleteItem(section: PlannerSection, itemId: string) {
    if (!userId) {
      return;
    }

    const confirmed = await confirmAction({
      message: 'This cannot be undone.',
      title: `Delete this ${sheetTitles[section]}?`,
    });

    if (!confirmed) {
      return;
    }

    setActiveItemId(itemId);
    const table = section === 'routine' ? 'routines' : section === 'schedule' ? 'schedule_blocks' : 'timetable_entries';
    const { error } = await supabase.from(table).delete().eq('id', itemId).eq('user_id', userId);
    setActiveItemId(null);

    if (error) {
      setFormError(error.message);
      return;
    }

    if (section === 'routine') {
      setRoutines((current) => current.filter((item) => item.id !== itemId));
    } else if (section === 'schedule') {
      setScheduleBlocks((current) => current.filter((item) => item.id !== itemId));
    } else {
      setTimetableEntries((current) => current.filter((item) => item.id !== itemId));
    }

    setSheetSection(null);
    setEditingId(null);
  }

  /* ---------- Quick actions ---------- */

  async function toggleRoutineComplete(routineId: string) {
    if (!userId) {
      return;
    }

    const today = todayKey();
    const isDone = routineCompletions.has(routineId);
    setActiveItemId(routineId);
    setScreenError('');

    const { error } = isDone
      ? await supabase
          .from('routine_completions')
          .delete()
          .eq('routine_id', routineId)
          .eq('user_id', userId)
          .eq('completion_date', today)
      : await supabase.from('routine_completions').insert({ completion_date: today, routine_id: routineId, user_id: userId });

    setActiveItemId(null);

    if (error) {
      setScreenError(error.message);
      return;
    }

    setRoutineCompletions((current) => {
      const next = new Set(current);

      if (isDone) {
        next.delete(routineId);
      } else {
        next.add(routineId);
      }

      return next;
    });
  }

  async function updateScheduleStatus(block: ScheduleBlockRow, status: ScheduleStatus) {
    if (!userId) {
      return;
    }

    setActiveItemId(block.id);
    setScreenError('');
    const { error } = await supabase.from('schedule_blocks').update({ status }).eq('id', block.id).eq('user_id', userId);
    setActiveItemId(null);

    if (error) {
      setScreenError(error.message);
      return;
    }

    setScheduleBlocks((current) => current.map((item) => (item.id === block.id ? { ...item, status } : item)));
  }

  /* ---------- Render ---------- */

  function renderSchedule() {
    return (
      <>
        <ScrollView
          contentContainerStyle={styles.strip}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.stripScroll}>
          {stripDates.map((dateKey, index) => {
            const date = addDays(new Date(), index);
            const active = dateKey === selectedDate;
            const hasBlocks = (blocksByDate.get(dateKey) ?? []).length > 0;

            return (
              <Pressable
                key={dateKey}
                accessibilityLabel={formatRelativeDate(dateKey)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedDate(dateKey)}
                style={[
                  styles.dayPill,
                  { backgroundColor: active ? colors.primary : colors.card, borderColor: colors.border },
                ]}>
                <Text style={[styles.dayPillWeekday, { color: active ? colors.heroMuted : colors.muted }]}>
                  {index === 0 ? 'Today' : weekdayLabels[date.getDay()]}
                </Text>
                <Text style={[styles.dayPillDate, { color: active ? colors.onPrimary : colors.text }]}>
                  {date.getDate()}
                </Text>
                <View
                  style={[
                    styles.dayPillDot,
                    { backgroundColor: hasBlocks ? (active ? colors.onPrimary : colors.primary) : 'transparent' },
                  ]}
                />
              </Pressable>
            );
          })}
        </ScrollView>

        <SectionHeader
          actionLabel="Add block"
          onAction={() => openCreate('schedule')}
          title={formatRelativeDate(selectedDate)}
        />
        {selectedBlocks.length === 0 ? (
          <EmptyState
            actionLabel="Plan a block"
            icon="event-available"
            onAction={() => openCreate('schedule')}
            text="Time-box study sessions, classes or breaks for this day."
            title="Nothing planned"
          />
        ) : (
          <View style={styles.list}>
            {selectedBlocks.map((block) => (
              <ScheduleCard
                key={block.id}
                block={block}
                busy={activeItemId === block.id}
                colors={colors}
                onEdit={() => openEditSchedule(block)}
                onStatus={(status) => updateScheduleStatus(block, status)}
                subjectName={block.linked_subject_id ? subjectById.get(block.linked_subject_id)?.name : undefined}
              />
            ))}
          </View>
        )}

        {laterBlocks.length ? (
          <>
            <SectionHeader title="Later" />
            <View style={styles.list}>
              {laterBlocks.map((block) => (
                <ScheduleCard
                  key={block.id}
                  block={block}
                  busy={activeItemId === block.id}
                  colors={colors}
                  onEdit={() => openEditSchedule(block)}
                  onStatus={(status) => updateScheduleStatus(block, status)}
                  showDate
                  subjectName={block.linked_subject_id ? subjectById.get(block.linked_subject_id)?.name : undefined}
                />
              ))}
            </View>
          </>
        ) : null}
      </>
    );
  }

  function renderRoutine() {
    const progress = todaysRoutines.length ? completedRoutineCount / todaysRoutines.length : 0;

    return (
      <>
        <Card style={styles.routineSummary}>
          <ProgressRing color={colors.accent} progress={progress} size={64} strokeWidth={7} trackColor={colors.elevated}>
            <Text style={[styles.routineSummaryValue, { color: colors.text }]}>{Math.round(progress * 100)}%</Text>
          </ProgressRing>
          <View style={styles.flex}>
            <Text style={[styles.routineSummaryTitle, { color: colors.text }]}>
              {completedRoutineCount} of {todaysRoutines.length} done today
            </Text>
            <Text style={[styles.routineSummaryText, { color: colors.muted }]}>
              {todaysRoutines.length && completedRoutineCount === todaysRoutines.length
                ? 'Routine complete. Great consistency!'
                : 'Tick items off as you go.'}
            </Text>
          </View>
        </Card>

        <SectionHeader actionLabel="Add routine" onAction={() => openCreate('routine')} title="Today" />
        {todaysRoutines.length === 0 ? (
          <EmptyState
            actionLabel="Add routine"
            icon="checklist"
            onAction={() => openCreate('routine')}
            text="Build a steady rhythm with daily or weekly habits."
            title="No routine for today"
          />
        ) : (
          <View style={styles.list}>
            {todaysRoutines.map((routine) => {
              const done = routineCompletions.has(routine.id);

              return (
                <Card key={routine.id} onPress={() => openEditRoutine(routine)} style={styles.itemCard}>
                  <Pressable
                    accessibilityLabel={done ? 'Mark as not done' : 'Mark as done'}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    disabled={activeItemId === routine.id}
                    hitSlop={8}
                    onPress={() => toggleRoutineComplete(routine.id)}
                    style={[
                      styles.check,
                      { borderColor: done ? colors.accent : colors.subtle },
                      done && { backgroundColor: colors.accent },
                    ]}>
                    {activeItemId === routine.id ? (
                      <ActivityIndicator color={colors.primary} size="small" />
                    ) : done ? (
                      <MaterialIcons color={colors.onPrimary} name="check" size={16} />
                    ) : null}
                  </Pressable>
                  <View style={styles.flex}>
                    <Text
                      style={[
                        styles.itemTitle,
                        { color: done ? colors.muted : colors.text },
                        done && styles.strikethrough,
                      ]}>
                      {routine.title}
                    </Text>
                    <Text style={[styles.itemMeta, { color: colors.muted }]}>
                      {formatTimeRange(routine.start_time, routine.end_time)} · {capitalize(routine.category)}
                    </Text>
                    {routine.description ? (
                      <Text style={[styles.itemText, { color: colors.muted }]}>{routine.description}</Text>
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}

        {otherRoutines.length ? (
          <>
            <SectionHeader title="Other routines" />
            <View style={styles.list}>
              {otherRoutines.map((routine) => (
                <Card key={routine.id} onPress={() => openEditRoutine(routine)} style={styles.itemCard}>
                  <View style={[styles.categoryBar, { backgroundColor: categoryColors[routine.category] }]} />
                  <View style={styles.flex}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>{routine.title}</Text>
                    <Text style={[styles.itemMeta, { color: colors.muted }]}>
                      {routine.repeat_type === 'weekly'
                        ? sortDays(routine.days_of_week ?? []).join(', ') || 'No days'
                        : repeatLabels[routine.repeat_type]}{' '}
                      · {formatTimeRange(routine.start_time, routine.end_time)}
                    </Text>
                  </View>
                  {!routine.is_active ? <Badge color={colors.muted} label="Paused" /> : null}
                </Card>
              ))}
            </View>
          </>
        ) : null}
      </>
    );
  }

  function renderTimetable() {
    return (
      <>
        <View style={styles.dayChips}>
          <ChipGroup
            onSelect={setSelectedDay}
            options={weekOrder.map((day) => {
              const count = timetableEntries.filter((entry) => entry.day_of_week === day).length;
              return { label: count ? `${day} · ${count}` : day, value: day };
            })}
            scrollable
            selected={selectedDay}
          />
        </View>

        <SectionHeader
          actionLabel="Add class"
          onAction={() => openCreate('timetable')}
          title={selectedDay === todayLabel() ? `${selectedDay} (today)` : selectedDay}
        />
        {dayEntries.length === 0 ? (
          <EmptyState
            actionLabel="Add class"
            icon="calendar-view-week"
            onAction={() => openCreate('timetable')}
            text="Add classes, labs or regular weekly commitments."
            title={`Nothing on ${selectedDay}`}
          />
        ) : (
          <View style={styles.list}>
            {dayEntries.map((entry) => {
              const subject = entry.subject_id ? subjectById.get(entry.subject_id) : undefined;

              return (
                <Card key={entry.id} onPress={() => openEditTimetable(entry)} style={styles.itemCard}>
                  <TimeColumn colors={colors} end={entry.end_time} start={entry.start_time} />
                  <View
                    style={[styles.categoryBar, { backgroundColor: subject?.color ?? categoryColors[entry.type] }]}
                  />
                  <View style={styles.flex}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>{entry.title}</Text>
                    <Text style={[styles.itemMeta, { color: colors.muted }]}>
                      {[capitalize(entry.type), entry.location, subject?.name].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </>
    );
  }

  const sheetTitle = sheetSection ? `${editingId ? 'Edit' : 'New'} ${sheetTitles[sheetSection]}` : '';

  return (
    <Screen onRefresh={() => loadPlanner({ silent: true })}>
      <ScreenHeader
        right={
          <IconButton
            accessibilityLabel={`Add ${sheetTitles[activeSection]}`}
            icon="add"
            onPress={() => openCreate(activeSection)}
            tone="primary"
          />
        }
        subtitle="Plan the day, then work the plan."
        title="Planner"
      />

      <SegmentedControl
        onChange={setActiveSection}
        options={[
          { icon: 'event-note', label: 'Schedule', value: 'schedule' },
          { icon: 'checklist', label: 'Routine', value: 'routine' },
          { icon: 'calendar-view-week', label: 'Timetable', value: 'timetable' },
        ]}
        value={activeSection}
      />

      <View style={styles.body}>
        {screenError ? <Banner actionLabel="Retry" message={screenError} onAction={() => loadPlanner()} /> : null}

        {isLoading ? (
          <LoadingState text="Loading planner…" />
        ) : activeSection === 'schedule' ? (
          renderSchedule()
        ) : activeSection === 'routine' ? (
          renderRoutine()
        ) : (
          renderTimetable()
        )}
      </View>

      <Sheet
        footer={
          <>
            {editingId && sheetSection ? (
              <Button
                icon="delete-outline"
                label="Delete"
                loading={activeItemId === editingId}
                onPress={() => deleteItem(sheetSection, editingId)}
                variant="danger"
              />
            ) : null}
            <Button
              label="Save"
              loading={isSaving}
              onPress={() => {
                if (sheetSection === 'routine') {
                  saveRoutine();
                } else if (sheetSection === 'schedule') {
                  saveSchedule();
                } else if (sheetSection === 'timetable') {
                  saveTimetable();
                }
              }}
              style={styles.flex}
            />
          </>
        }
        onClose={closeSheet}
        title={sheetTitle}
        visible={sheetSection !== null}>
        {formError ? <Banner message={formError} /> : null}

        {sheetSection === 'routine' ? (
          <>
            <TextField
              label="Title"
              onChangeText={(title) => setRoutineForm((current) => ({ ...current, title }))}
              placeholder="Morning revision"
              value={routineForm.title}
            />
            <TimeFields
              end={routineForm.end_time}
              onEnd={(end_time) => setRoutineForm((current) => ({ ...current, end_time }))}
              onStart={(start_time) => setRoutineForm((current) => ({ ...current, start_time }))}
              start={routineForm.start_time}
            />
            <ChipGroup
              label="Repeat"
              onSelect={(repeat_type) => setRoutineForm((current) => ({ ...current, repeat_type }))}
              options={(['daily', 'weekly', 'none'] as RepeatType[]).map((value) => ({
                label: repeatLabels[value],
                value,
              }))}
              selected={routineForm.repeat_type}
            />
            {routineForm.repeat_type === 'weekly' ? (
              <ChipGroup
                label="Days"
                onSelect={(day) =>
                  setRoutineForm((current) => ({
                    ...current,
                    days_of_week: current.days_of_week.includes(day)
                      ? current.days_of_week.filter((item) => item !== day)
                      : [...current.days_of_week, day],
                  }))
                }
                options={weekOrder.map((day) => ({ label: day, value: day }))}
                selected={routineForm.days_of_week}
              />
            ) : null}
            <ChipGroup
              label="Category"
              onSelect={(category) => setRoutineForm((current) => ({ ...current, category }))}
              options={toOptions<RoutineCategory>(['study', 'personal', 'health', 'work', 'exam', 'other'])}
              selected={routineForm.category}
            />
            <TextField
              label="Notes"
              multiline
              onChangeText={(description) => setRoutineForm((current) => ({ ...current, description }))}
              placeholder="Optional"
              value={routineForm.description}
            />
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: routineForm.is_active }}
              onPress={() => setRoutineForm((current) => ({ ...current, is_active: !current.is_active }))}
              style={[styles.toggleRow, { backgroundColor: colors.elevated }]}>
              <View style={styles.flex}>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>Active</Text>
                <Text style={[styles.toggleText, { color: colors.muted }]}>Paused routines are hidden from today.</Text>
              </View>
              <MaterialIcons
                color={routineForm.is_active ? colors.accent : colors.subtle}
                name={routineForm.is_active ? 'toggle-on' : 'toggle-off'}
                size={40}
              />
            </Pressable>
          </>
        ) : null}

        {sheetSection === 'schedule' ? (
          <>
            <TextField
              label="Title"
              onChangeText={(title) => setScheduleForm((current) => ({ ...current, title }))}
              placeholder="Revise chapter 4"
              value={scheduleForm.title}
            />
            <TextField
              autoCapitalize="none"
              error={
                scheduleForm.scheduled_date && !isValidDateKey(scheduleForm.scheduled_date)
                  ? 'Use the format YYYY-MM-DD.'
                  : undefined
              }
              label="Date"
              onChangeText={(scheduled_date) => setScheduleForm((current) => ({ ...current, scheduled_date }))}
              placeholder="YYYY-MM-DD"
              value={scheduleForm.scheduled_date}
            />
            <ChipGroup
              onSelect={(scheduled_date) => setScheduleForm((current) => ({ ...current, scheduled_date }))}
              options={[0, 1, 2, 7].map((offset) => {
                const key = toDateKey(addDays(new Date(), offset));
                return { label: offset === 7 ? 'Next week' : formatRelativeDate(key), value: key };
              })}
              selected={scheduleForm.scheduled_date}
            />
            <TimeFields
              end={scheduleForm.end_time}
              onEnd={(end_time) => setScheduleForm((current) => ({ ...current, end_time }))}
              onStart={(start_time) => setScheduleForm((current) => ({ ...current, start_time }))}
              start={scheduleForm.start_time}
            />
            <ChipGroup
              label="Category"
              onSelect={(category) => setScheduleForm((current) => ({ ...current, category }))}
              options={toOptions<ScheduleCategory>(['study', 'task', 'exam', 'work', 'personal', 'health', 'break', 'other'])}
              selected={scheduleForm.category}
            />
            {editingId ? (
              <ChipGroup
                label="Status"
                onSelect={(status) => setScheduleForm((current) => ({ ...current, status }))}
                options={toOptions<ScheduleStatus>(['planned', 'completed', 'skipped'])}
                selected={scheduleForm.status}
              />
            ) : null}
            <ChipGroup
              label="Subject"
              onSelect={(value) =>
                setScheduleForm((current) => ({ ...current, linked_subject_id: value === NONE ? null : value }))
              }
              options={[
                { label: 'None', value: NONE },
                ...subjects.map((subject) => ({ dotColor: subject.color, label: subject.name, value: subject.id })),
              ]}
              scrollable
              selected={scheduleForm.linked_subject_id ?? NONE}
            />
            <ChipGroup
              label="Task"
              onSelect={(value) =>
                setScheduleForm((current) => ({ ...current, linked_task_id: value === NONE ? null : value }))
              }
              options={[{ label: 'None', value: NONE }, ...tasks.map((task) => ({ label: task.title, value: task.id }))]}
              scrollable
              selected={scheduleForm.linked_task_id ?? NONE}
            />
            <TextField
              label="Notes"
              multiline
              onChangeText={(description) => setScheduleForm((current) => ({ ...current, description }))}
              placeholder="Optional"
              value={scheduleForm.description}
            />
          </>
        ) : null}

        {sheetSection === 'timetable' ? (
          <>
            <TextField
              label="Title"
              onChangeText={(title) => setTimetableForm((current) => ({ ...current, title }))}
              placeholder="Physics lecture"
              value={timetableForm.title}
            />
            <ChipGroup
              label="Day"
              onSelect={(day_of_week) => setTimetableForm((current) => ({ ...current, day_of_week }))}
              options={weekOrder.map((day) => ({ label: day, value: day }))}
              selected={timetableForm.day_of_week}
            />
            <TimeFields
              end={timetableForm.end_time}
              onEnd={(end_time) => setTimetableForm((current) => ({ ...current, end_time }))}
              onStart={(start_time) => setTimetableForm((current) => ({ ...current, start_time }))}
              start={timetableForm.start_time}
            />
            <TextField
              label="Location"
              onChangeText={(location) => setTimetableForm((current) => ({ ...current, location }))}
              placeholder="Room 204"
              value={timetableForm.location}
            />
            <ChipGroup
              label="Type"
              onSelect={(type) => setTimetableForm((current) => ({ ...current, type }))}
              options={toOptions<TimetableType>(['class', 'lab', 'study', 'work', 'personal', 'other'])}
              selected={timetableForm.type}
            />
            <ChipGroup
              label="Subject"
              onSelect={(value) =>
                setTimetableForm((current) => ({ ...current, subject_id: value === NONE ? null : value }))
              }
              options={[
                { label: 'None', value: NONE },
                ...subjects.map((subject) => ({ dotColor: subject.color, label: subject.name, value: subject.id })),
              ]}
              scrollable
              selected={timetableForm.subject_id ?? NONE}
            />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function ScheduleCard({
  block,
  busy,
  colors,
  onEdit,
  onStatus,
  showDate,
  subjectName,
}: {
  block: ScheduleBlockRow;
  busy: boolean;
  colors: AppColors;
  onEdit: () => void;
  onStatus: (status: ScheduleStatus) => void;
  showDate?: boolean;
  subjectName?: string;
}) {
  const isPlanned = block.status === 'planned';

  return (
    <Card onPress={onEdit} style={[styles.itemCard, !isPlanned && styles.dimmed]}>
      <TimeColumn colors={colors} end={block.end_time} start={block.start_time} />
      <View style={[styles.categoryBar, { backgroundColor: categoryColors[block.category] ?? colors.primary }]} />
      <View style={styles.flex}>
        <Text style={[styles.itemTitle, { color: colors.text }, block.status === 'completed' && styles.strikethrough]}>
          {block.title}
        </Text>
        <Text style={[styles.itemMeta, { color: colors.muted }]}>
          {[showDate ? formatRelativeDate(block.scheduled_date) : null, capitalize(block.category), subjectName]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {block.description ? (
          <Text numberOfLines={2} style={[styles.itemText, { color: colors.muted }]}>
            {block.description}
          </Text>
        ) : null}
        <View style={styles.statusRow}>
          {busy ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : isPlanned ? (
            <>
              <StatusButton color={colors.success} icon="check" label="Done" onPress={() => onStatus('completed')} />
              <StatusButton color={colors.muted} icon="redo" label="Skip" onPress={() => onStatus('skipped')} />
            </>
          ) : (
            <>
              <Badge
                color={block.status === 'completed' ? colors.success : colors.warning}
                icon={block.status === 'completed' ? 'check-circle' : 'remove-circle-outline'}
                label={capitalize(block.status)}
              />
              <StatusButton color={colors.primary} icon="undo" label="Undo" onPress={() => onStatus('planned')} />
            </>
          )}
        </View>
      </View>
    </Card>
  );
}

function StatusButton({
  color,
  icon,
  label,
  onPress,
}: {
  color: string;
  icon: 'check' | 'redo' | 'undo';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      style={[styles.statusButton, { backgroundColor: `${color}1A` }]}>
      <MaterialIcons color={color} name={icon} size={14} />
      <Text style={[styles.statusButtonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function TimeColumn({ colors, end, start }: { colors: AppColors; end: string | null; start: string | null }) {
  return (
    <View style={styles.timeColumn}>
      <Text style={[styles.timeStart, { color: colors.text }]}>{trimTime(start) || '—'}</Text>
      {end ? <Text style={[styles.timeEnd, { color: colors.muted }]}>{trimTime(end)}</Text> : null}
    </View>
  );
}

function TimeFields({
  end,
  onEnd,
  onStart,
  start,
}: {
  end: string;
  onEnd: (value: string) => void;
  onStart: (value: string) => void;
  start: string;
}) {
  const startError = start.trim() && !normalizeTime(start) ? 'Use HH:MM' : undefined;
  const endError = end.trim() && !normalizeTime(end) ? 'Use HH:MM' : undefined;

  return (
    <View style={styles.twoColumn}>
      <View style={styles.flex}>
        <TextField
          error={startError}
          keyboardType="numbers-and-punctuation"
          label="Start"
          onChangeText={onStart}
          placeholder="09:00"
          value={start}
        />
      </View>
      <View style={styles.flex}>
        <TextField
          error={endError}
          keyboardType="numbers-and-punctuation"
          label="End"
          onChangeText={onEnd}
          placeholder="10:30"
          value={end}
        />
      </View>
    </View>
  );
}

function emptyRoutineForm(): RoutineForm {
  return {
    category: 'study',
    days_of_week: [todayLabel()],
    description: '',
    end_time: '',
    is_active: true,
    repeat_type: 'daily',
    start_time: '',
    title: '',
  };
}

function emptyScheduleForm(date: string): ScheduleForm {
  return {
    category: 'study',
    description: '',
    end_time: '',
    linked_subject_id: null,
    linked_task_id: null,
    scheduled_date: date,
    start_time: '',
    status: 'planned',
    title: '',
  };
}

function emptyTimetableForm(day: string): TimetableForm {
  return {
    day_of_week: day,
    end_time: '',
    location: '',
    start_time: '',
    subject_id: null,
    title: '',
    type: 'class',
  };
}

function shouldShowToday(routine: RoutineRow) {
  if (routine.repeat_type === 'weekly') {
    return (routine.days_of_week ?? []).includes(todayLabel());
  }

  return true;
}

function sortDays(days: string[]) {
  return [...days].sort((first, second) => weekOrder.indexOf(first) - weekOrder.indexOf(second));
}

function sortByTime<T extends { start_time: string | null }>(items: T[]) {
  return [...items].sort((first, second) => trimTime(first.start_time).localeCompare(trimTime(second.start_time)));
}

function sortSchedule(blocks: ScheduleBlockRow[]) {
  return [...blocks].sort(
    (first, second) =>
      first.scheduled_date.localeCompare(second.scheduled_date) ||
      trimTime(first.start_time).localeCompare(trimTime(second.start_time)),
  );
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).replace('_', ' ');
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  body: {
    marginTop: spacing.lg,
  },
  list: {
    gap: 10,
  },
  stripScroll: {
    marginHorizontal: -spacing.xl,
  },
  strip: {
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  dayPill: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
    paddingVertical: 10,
    width: 58,
  },
  dayPillWeekday: {
    fontSize: 11,
    fontWeight: '600',
  },
  dayPillDate: {
    fontSize: 19,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  dayPillDot: {
    borderRadius: 3,
    height: 5,
    width: 5,
  },
  dayChips: {
    marginBottom: -spacing.lg,
  },
  itemCard: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    padding: 14,
  },
  dimmed: {
    opacity: 0.7,
  },
  timeColumn: {
    minWidth: 44,
  },
  timeStart: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  timeEnd: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  categoryBar: {
    alignSelf: 'stretch',
    borderRadius: 2,
    width: 4,
  },
  check: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  strikethrough: {
    textDecorationLine: 'line-through',
  },
  itemMeta: {
    fontSize: 13,
    marginTop: 3,
  },
  itemText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 10,
  },
  statusButton: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  routineSummary: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  routineSummaryValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  routineSummaryTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  routineSummaryText: {
    fontSize: 13,
    marginTop: 2,
  },
  twoColumn: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  toggleRow: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    marginBottom: spacing.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  toggleText: {
    fontSize: 12,
    marginTop: 2,
  },
});
