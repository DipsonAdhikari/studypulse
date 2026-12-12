import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { HabitFormSheet } from '@/components/habit-form';
import { CheckInSheet, HabitRow, isFinished, QuitCard } from '@/components/habit-item';
import { RunLogSheet } from '@/components/log-sheets';
import { EmptyCard, FeatureCard } from '@/components/ui/feature';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Banner, HeroSurface, IconButton, LoadingState, SectionHeader } from '@/components/ui/primitives';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useFocusRefresh } from '@/hooks/use-focus-refresh';
import { useWideWeb } from '@/hooks/use-wide-web';
import { formatRelativeDate, toDateKey } from '@/lib/date';
import {
  autoStatus,
  buildDay,
  CheckInStatus,
  daysClean,
  DayItem,
  Habit,
  PartOfDay,
  partOfDay,
  partOfDayLabels,
  statusFor,
  streakInfo,
} from '@/lib/habits';
import { addTodo, fetchTodos, setTodoDone, Todo } from '@/lib/todos-api';

const partOrder: PartOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

/** Today's habit check-ins, quit habits and to-dos (shown on the Habits tab). */
export function HabitsToday() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const { checkIn, error: habitsError, habits, index, isLoading, refresh } = useHabits();
  const userId = session?.user.id;

  const [now, setNow] = useState(() => new Date());
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTodo, setNewTodo] = useState('');
  const todoInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  // Website on a wide screen: with no habits yet, the start card and to-dos sit side by side.
  const isWideWeb = useWideWeb();
  const [error, setError] = useState('');
  const [sheetItem, setSheetItem] = useState<DayItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [runFor, setRunFor] = useState<Habit | null>(null);

  const today = toDateKey(now);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const loadExtras = useCallback(async () => {
    if (!userId) return;
    setNow(new Date());

    setTodos(await fetchTodos(userId).catch(() => []));
  }, [userId]);

  const onFocus = useCallback(
    async (options?: { silent?: boolean }) => {
      await Promise.all([options?.silent ? refresh({ silent: true }) : Promise.resolve(), loadExtras()]);
    },
    [loadExtras, refresh],
  );

  useFocusRefresh(onFocus);

  const builds = useMemo(() => habits.filter((habit) => habit.kind === 'build'), [habits]);
  const quits = useMemo(() => habits.filter((habit) => habit.kind === 'quit' && habit.is_active), [habits]);
  const items = useMemo(() => buildDay(builds, index, today, now), [builds, index, now, today]);
  const streaks = useMemo(() => new Map(builds.map((habit) => [habit.id, streakInfo(habit, index, now).current])), [builds, index, now]);
  const groups = partOrder
    .map((part) => ({ items: items.filter((item) => partOfDay(item.habit) === part), part }))
    .filter((group) => group.items.length > 0);

  const done = items.filter((item) => item.status === 'done' || item.status === 'late').length;
  const progress = items.length ? done / items.length : 0;
  const openTodos = todos.filter((todo) => todo.status === 'pending' && (!todo.due_date || todo.due_date <= today)).slice(0, 5);

  async function setStatus(habit: Habit, status: CheckInStatus | null) {
    setError('');
    try {
      await checkIn(habit, today, status);
      if (habit.log_kind === 'run' && (status === 'done' || status === 'late')) setRunFor(habit);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save that.');
    }
  }

  function quickCheck(item: DayItem) {
    setStatus(item.habit, isFinished(item.status) ? null : autoStatus(item.habit, today, new Date()));
  }

  async function toggleTodo(todo: Todo) {
    if (!userId) return;
    const done = todo.status !== 'complete';
    setTodos((list) => list.map((item) => (item.id === todo.id ? { ...item, status: done ? 'complete' : 'pending' } : item)));
    try {
      await setTodoDone(userId, todo.id, done);
    } catch {
      setTodos((list) => list.map((item) => (item.id === todo.id ? todo : item)));
    }
  }

  async function submitTodo() {
    const title = newTodo.trim();
    if (!userId || !title) return;
    setNewTodo('');
    try {
      const created = await addTodo(userId, title, null);
      setTodos((list) => [...list, created]);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not add the to-do.');
    }
  }

  const splitEmpty = isWideWeb && !isLoading && habits.length === 0;
  const todoSection = (
    <>
      <SectionHeader actionLabel="See all" onAction={() => router.push('/todos')} title="To-do" />
      <FeatureCard align="stretch" feature="todo" style={[styles.todos, splitEmpty && styles.splitTodos]}>
        {openTodos.map((todo) => (
          <Pressable
            key={todo.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: todo.status === 'complete' }}
            onPress={() => toggleTodo(todo)}
            style={styles.todo}>
            <MaterialIcons
              color={todo.status === 'complete' ? colors.success : colors.subtle}
              name={todo.status === 'complete' ? 'check-circle' : 'radio-button-unchecked'}
              size={22}
            />
            <Text
              numberOfLines={2}
              style={[
                styles.todoText,
                { color: todo.status === 'complete' ? colors.muted : colors.text },
                todo.status === 'complete' && styles.strike,
              ]}>
              {todo.title}
            </Text>
            {todo.due_date && todo.due_date < today ? (
              <Text style={[styles.todoDue, { color: colors.danger }]}>{formatRelativeDate(todo.due_date)}</Text>
            ) : null}
          </Pressable>
        ))}
        <Pressable onPress={() => todoInput.current?.focus()} style={styles.todoAdd}>
          <MaterialIcons color={colors.primary} name="add" size={22} />
          <TextInput
            ref={todoInput}
            onChangeText={setNewTodo}
            onSubmitEditing={submitTodo}
            placeholder="Add a to-do"
            placeholderTextColor={colors.subtle}
            returnKeyType="done"
            style={[styles.todoInput, { color: colors.text }]}
            value={newTodo}
          />
          {newTodo.trim() ? <IconButton accessibilityLabel="Add to-do" icon="arrow-upward" onPress={submitTodo} size={32} tone="primary" /> : null}
        </Pressable>
      </FeatureCard>
    </>
  );

  return (
    <>
      {error || habitsError ? <Banner actionLabel="Retry" message={error || habitsError} onAction={() => refresh()} /> : null}

      {isLoading ? (
        <LoadingState text="Loading your habits…" />
      ) : splitEmpty ? (
        <View style={styles.split}>
          <View style={styles.splitHalf}>
            <SectionHeader title="Habits" />
            <EmptyCard
              actionLabel="Add your first habit"
              centered
              feature="habits"
              icon="add-task"
              onAction={() => setFormOpen(true)}
              style={styles.splitCard}
              text="Drink water, a short walk, reading… or a bad habit to quit."
              title="Start with one small habit"
            />
          </View>
          <View style={styles.splitHalf}>{todoSection}</View>
        </View>
      ) : habits.length === 0 ? (
        <EmptyCard
          actionLabel="Add your first habit"
          feature="habits"
          icon="add-task"
          onAction={() => setFormOpen(true)}
          text="Drink water, a short walk, reading… or a bad habit to quit."
          title="Start with one small habit"
        />
      ) : (
        <>
          {items.length > 0 ? (
            <HeroSurface style={styles.hero}>
              <ProgressRing color="#fff" progress={progress} size={84} strokeWidth={9} trackColor="rgba(255,255,255,0.22)">
                <Text style={styles.heroPercent}>{Math.round(progress * 100)}%</Text>
              </ProgressRing>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{done === items.length ? 'All done today! 🎉' : `${done} of ${items.length} done`}</Text>
                <Text style={styles.heroText}>
                  {done === items.length
                    ? 'Enjoy the rest of your day.'
                    : `${items.length - done} habit${items.length - done === 1 ? '' : 's'} to go. Keep the chain alive.`}
                </Text>
              </View>
            </HeroSurface>
          ) : null}

          {groups.map((group) => (
            <View key={group.part}>
              <Text style={[styles.groupLabel, { color: colors.muted }]}>{partOfDayLabels[group.part]}</Text>
              {group.items.map((item) => (
                <HabitRow
                  key={item.habit.id}
                  item={item}
                  onCheck={() => quickCheck(item)}
                  onLongPress={() => setSheetItem(item)}
                  onOpen={() => router.push({ params: { id: item.habit.id }, pathname: '/habit/[id]' })}
                  streak={streaks.get(item.habit.id) ?? 0}
                />
              ))}
            </View>
          ))}

          {items.length === 0 && builds.length > 0 ? (
            <Text style={[styles.muted, { color: colors.muted }]}>No habits scheduled today. Rest day! 🌿</Text>
          ) : null}

          {quits.length > 0 ? (
            <>
              <Text style={[styles.groupLabel, { color: colors.muted }]}>Breaking free</Text>
              {quits.map((habit) => {
                const status = statusFor(habit, today, index, now).status;
                return (
                  <QuitCard
                    key={habit.id}
                    cleanDays={daysClean(habit, index, now)}
                    habit={habit}
                    onConfirm={() => setStatus(habit, status === 'done' ? null : 'done')}
                    onOpen={() => router.push({ params: { id: habit.id }, pathname: '/habit/[id]' })}
                    onSlip={() => setStatus(habit, status === 'slipped' ? null : 'slipped')}
                    status={status}
                  />
                );
              })}
            </>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => setFormOpen(true)}
            style={({ pressed }) => [styles.addHabit, { borderColor: colors.border }, pressed && styles.pressed]}>
            <MaterialIcons color={colors.primary} name="add" size={20} />
            <Text style={[styles.addHabitText, { color: colors.primary }]}>Add habit</Text>
          </Pressable>
        </>
      )}

      {splitEmpty ? null : todoSection}

      <CheckInSheet
        item={sheetItem}
        onClose={() => setSheetItem(null)}
        onSelect={(status) => {
          if (sheetItem) setStatus(sheetItem.habit, status);
          setSheetItem(null);
        }}
      />
      <HabitFormSheet habit={null} onClose={() => setFormOpen(false)} visible={formOpen} />
      <RunLogSheet dateKey={today} habitId={runFor?.id ?? null} onClose={() => setRunFor(null)} visible={!!runFor} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  muted: {
    fontSize: 14,
    marginBottom: spacing.lg,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  empty: {
    gap: spacing.md,
    padding: spacing.xl,
  },
  emptyIcon: {
    alignItems: 'center',
    borderRadius: radius.lg,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22,
  },
  hero: {
    alignItems: 'center',
    borderRadius: radius.xl,
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  heroPercent: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  heroTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
  },
  heroText: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
    textTransform: 'uppercase',
  },
  addHabit: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderStyle: 'dashed',
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
  },
  addHabitText: {
    fontSize: 14,
    fontWeight: '700',
  },
  todos: {
    gap: 2,
    paddingVertical: spacing.sm,
  },
  todo: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 9,
  },
  todoText: {
    flex: 1,
    fontSize: 15,
  },
  todoDue: {
    fontSize: 12,
    fontWeight: '700',
  },
  split: {
    alignItems: 'stretch',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  splitHalf: {
    flex: 1,
  },
  splitCard: {
    flex: 1,
    marginBottom: 0,
  },
  splitTodos: {
    flex: 1,
    marginBottom: 0,
    minHeight: 380,
  },
  todoAdd: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 44,
  },
  todoInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 8,
  },
});
