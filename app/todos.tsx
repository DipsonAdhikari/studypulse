import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BackButton } from '@/components/ui/back-button';
import { Badge, EmptyCard, FeatureCard } from '@/components/ui/feature';
import { Banner, IconButton, LoadingState, SectionHeader } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { featureColors, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { confirmAction } from '@/lib/confirm';
import { formatRelativeDate, toDateKey } from '@/lib/date';
import { addTodo, deleteTodo, fetchTodos, setTodoDone, Todo } from '@/lib/todos-api';

export default function TodosScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [forToday, setForToday] = useState(false);
  const userId = session?.user.id;

  const load = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) return;
      if (!options?.silent) setIsLoading(true);
      try {
        setTodos(await fetchTodos(userId));
        setError('');
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load to-dos.');
      } finally {
        setIsLoading(false);
      }
    },
    [userId],
  );

  useFocusRefresh(load);

  async function add() {
    const title = draft.trim();
    if (!userId || !title) return;
    setDraft('');
    try {
      const todo = await addTodo(userId, title, forToday ? toDateKey(new Date()) : null);
      setTodos((list) => [...list, todo]);
    } catch (addError) {
      setDraft(title);
      setError(addError instanceof Error ? addError.message : 'Could not add.');
    }
  }

  async function toggle(todo: Todo) {
    if (!userId) return;
    const done = todo.status !== 'complete';
    setTodos((list) =>
      list.map((item) =>
        item.id === todo.id ? { ...item, completed_at: done ? new Date().toISOString() : null, status: done ? 'complete' : 'pending' } : item,
      ),
    );
    try {
      await setTodoDone(userId, todo.id, done);
    } catch {
      load({ silent: true });
    }
  }

  async function remove(todo: Todo) {
    if (!userId || !(await confirmAction({ message: todo.title, title: 'Delete this to-do?' }))) return;
    setTodos((list) => list.filter((item) => item.id !== todo.id));
    await deleteTodo(userId, todo.id).catch(() => load({ silent: true }));
  }

  const open = todos.filter((todo) => todo.status !== 'complete');
  const done = todos.filter((todo) => todo.status === 'complete');

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} onRefresh={() => load({ silent: true })}>
      <ScreenHeader left={<BackButton />} subtitle="One-off things to get done." title="To-do" />
      {error ? <Banner actionLabel="Retry" message={error} onAction={() => load()} /> : null}

      <FeatureCard feature="todo" style={styles.addCard}>
        <Badge feature="todo" icon="checklist" size={34} />
        <TextInput
          onChangeText={setDraft}
          onSubmitEditing={add}
          placeholder="Add a to-do…"
          placeholderTextColor={colors.subtle}
          returnKeyType="done"
          style={[styles.input, { color: colors.text }]}
          submitBehavior="submit"
          value={draft}
        />
        <Pressable
          accessibilityLabel="Due today"
          accessibilityState={{ selected: forToday }}
          onPress={() => setForToday((value) => !value)}
          style={[styles.todayChip, { backgroundColor: forToday ? featureColors.todo.main : colors.card }]}>
          <MaterialIcons color={forToday ? '#FFFFFF' : colors.muted} name="today" size={16} />
          <Text style={[styles.todayText, { color: forToday ? '#FFFFFF' : colors.muted }]}>Today</Text>
        </Pressable>
        <IconButton accessibilityLabel="Add to-do" disabled={!draft.trim()} icon="add" onPress={add} size={38} tone="primary" />
      </FeatureCard>

      {isLoading ? (
        <LoadingState text="Loading…" />
      ) : open.length === 0 && done.length === 0 ? (
        <EmptyCard feature="todo" icon="checklist" text="Type above to add something. Long-press an item to delete it." title="Nothing to do" />
      ) : (
        <>
          <SectionHeader title={open.length ? `Open · ${open.length}` : 'All clear 🎉'} />
          <FeatureCard align="stretch" feature="todo" style={styles.list}>
            {open.map((todo) => (
              <TodoRow key={todo.id} onLongPress={() => remove(todo)} onPress={() => toggle(todo)} todo={todo} />
            ))}
            {open.length === 0 ? <Text style={{ color: colors.muted }}>Everything’s done.</Text> : null}
          </FeatureCard>
          {done.length > 0 ? (
            <>
              <SectionHeader title="Done this week" />
              <FeatureCard align="stretch" feature="slate" style={styles.list}>
                {done.map((todo) => (
                  <TodoRow key={todo.id} onLongPress={() => remove(todo)} onPress={() => toggle(todo)} todo={todo} />
                ))}
              </FeatureCard>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function TodoRow({ onLongPress, onPress, todo }: { onLongPress: () => void; onPress: () => void; todo: Todo }) {
  const { colors } = usePreferences();
  const done = todo.status === 'complete';
  const overdue = !done && todo.due_date !== null && todo.due_date < toDateKey(new Date());

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      onLongPress={onLongPress}
      onPress={onPress}
      style={styles.row}>
      <MaterialIcons color={done ? featureColors.todo.main : colors.subtle} name={done ? 'check-circle' : 'radio-button-unchecked'} size={24} />
      <View style={styles.flex}>
        <Text style={[styles.title, { color: done ? colors.muted : colors.text }, done && styles.strike]}>{todo.title}</Text>
        {todo.due_date && !done ? (
          <Text style={[styles.meta, { color: overdue ? colors.danger : colors.muted }]}>{formatRelativeDate(todo.due_date)}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  addCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: spacing.sm,
  },
  todayChip: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  todayText: {
    fontSize: 12,
    fontWeight: '700',
  },
  list: {
    gap: spacing.md,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  meta: {
    fontSize: 12,
    marginTop: 2,
  },
});
