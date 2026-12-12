import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HabitFormSheet } from '@/components/habit-form';
import { HabitsToday } from '@/components/habits-today';
import { EmptyCard } from '@/components/ui/feature';
import { Banner, IconButton, LoadingState, SegmentedControl } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { radius, spacing } from '@/constants/app-theme';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useFocusRefresh } from '@/hooks/use-focus-refresh';
import { useWideWeb } from '@/hooks/use-wide-web';
import { addDays, toDateKey, weekdayLabels } from '@/lib/date';
import { daysClean, earnedBadges, Habit, habitColor, habitIcon, HabitKind, isDueOn, repeatLabel, sortHabits, streakInfo } from '@/lib/habits';

export default function HabitsScreen() {
  const { colors } = usePreferences();
  const { error, habits, isLoading, refresh } = useHabits();
  const [view, setView] = useState<'today' | 'all'>('today');
  const isWideWeb = useWideWeb();
  // Website on a wide screen: habit cards in two columns.
  const cell = (key: string, node: React.ReactNode) =>
    isWideWeb ? (
      <View key={key} style={styles.wideCell}>
        {node}
      </View>
    ) : (
      node
    );
  const [kind, setKind] = useState<HabitKind>('build');
  const [formOpen, setFormOpen] = useState(false);

  useFocusRefresh(useCallback((options) => (options?.silent ? refresh({ silent: true }) : undefined), [refresh]));

  const list = useMemo(() => sortHabits(habits.filter((habit) => habit.kind === kind)), [habits, kind]);
  const active = list.filter((habit) => habit.is_active);
  const paused = list.filter((habit) => !habit.is_active);
  const counts = { build: habits.filter((h) => h.kind === 'build').length, quit: habits.filter((h) => h.kind === 'quit').length };

  return (
    <Screen onRefresh={() => refresh({ silent: true })}>
      <ScreenHeader
        right={<IconButton accessibilityLabel="Add habit" icon="add" onPress={() => setFormOpen(true)} tone="primary" />}
        subtitle="Build good ones. Break bad ones."
        title="Habits"
      />

      <SegmentedControl
        onChange={setView}
        options={[
          { icon: 'today', label: 'Today', value: 'today' },
          { icon: 'list', label: 'All habits', value: 'all' },
        ]}
        value={view}
      />
      <View style={styles.gap} />

      {view === 'today' ? (
        <HabitsToday />
      ) : (
        <>
          {error ? <Banner actionLabel="Retry" message={error} onAction={() => refresh()} /> : null}

          <SegmentedControl
            onChange={setKind}
            options={[
              { icon: 'add-task', label: `Build${counts.build ? ` · ${counts.build}` : ''}`, value: 'build' },
              { icon: 'block', label: `Quit${counts.quit ? ` · ${counts.quit}` : ''}`, value: 'quit' },
            ]}
            value={kind}
          />

          <View style={styles.list}>
            {isLoading ? (
              <LoadingState text="Loading habits…" />
            ) : list.length === 0 ? (
              <EmptyCard
                actionLabel={kind === 'build' ? 'Add a habit' : 'Quit something'}
                feature={kind === 'build' ? 'habits' : 'focus'}
                icon={kind === 'build' ? 'add-task' : 'block'}
                onAction={() => setFormOpen(true)}
                text={
                  kind === 'build'
                    ? 'Pick something small you can do every day.'
                    : 'Count clean days. A slip just starts a new streak.'
                }
                title={kind === 'build' ? 'No habits yet' : 'Nothing to quit yet'}
              />
            ) : (
              <>
                <View style={isWideWeb && styles.wideGrid}>
                  {active.map((habit) =>
                    cell(habit.id, kind === 'build' ? <BuildCard key={habit.id} habit={habit} /> : <QuitRow key={habit.id} habit={habit} />),
                  )}
                </View>
                {paused.length > 0 ? <Text style={[styles.groupLabel, { color: colors.muted }]}>Paused</Text> : null}
                <View style={isWideWeb && styles.wideGrid}>
                  {paused.map((habit) =>
                    cell(habit.id, kind === 'build' ? <BuildCard key={habit.id} habit={habit} /> : <QuitRow key={habit.id} habit={habit} />),
                  )}
                </View>
              </>
            )}
          </View>
        </>
      )}

      <HabitFormSheet habit={null} initialKind={kind} onClose={() => setFormOpen(false)} visible={formOpen} />
    </Screen>
  );
}

function BuildCard({ habit }: { habit: Habit }) {
  const { colors } = usePreferences();
  const { index } = useHabits();
  const color = habitColor(habit);
  const info = streakInfo(habit, index);
  const badges = earnedBadges(info.best).length;
  const today = new Date();
  const week = Array.from({ length: 7 }, (_, offset) => {
    const date = addDays(today, offset - 6);
    const key = toDateKey(date);
    const status = index.get(habit.id)?.get(key)?.status;
    return { due: isDueOn(habit, key, index), isToday: offset === 6, key, label: weekdayLabels[date.getDay()][0], status };
  });

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ params: { id: habit.id }, pathname: '/habit/[id]' })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, opacity: habit.is_active ? 1 : 0.55 },
        pressed && styles.pressed,
      ]}>
      <HabitTint color={color} />
      <View style={styles.cardTop}>
        <HabitBadge color={color} icon={habitIcon(habit)} />
        <View style={styles.flex}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
            {habit.title}
          </Text>
          <Text numberOfLines={1} style={[styles.meta, { color: colors.muted }]}>
            {repeatLabel(habit)}
            {habit.start_time ? ` · ${habit.start_time.slice(0, 5)}` : ''}
            {habit.reminder && habit.start_time ? ' · 🔔' : ''}
          </Text>
        </View>
        <View style={styles.streakBox}>
          <View style={styles.streakRow}>
            <MaterialIcons color={info.current ? '#F97316' : colors.subtle} name="local-fire-department" size={18} />
            <Text style={[styles.streakValue, { color: colors.text }]}>{info.current}</Text>
          </View>
          {badges ? (
            <Text style={[styles.badgeCount, { color: colors.muted }]}>
              {badges} badge{badges === 1 ? '' : 's'}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.week}>
        {week.map((day) => {
          const success = day.status === 'done' || day.status === 'late';
          return (
            <View key={day.key} style={styles.day}>
              <Text style={[styles.dayLabel, { color: day.isToday ? colors.text : colors.subtle }]}>{day.label}</Text>
              <View
                style={[
                  styles.dot,
                  !day.due && { backgroundColor: colors.elevated },
                  day.due && !success && { borderColor: day.isToday ? color : colors.border, borderWidth: 2 },
                  success && { backgroundColor: day.status === 'late' ? colors.warning : color },
                ]}>
                {success ? <MaterialIcons color="#fff" name="check" size={12} /> : null}
              </View>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

function QuitRow({ habit }: { habit: Habit }) {
  const { colors } = usePreferences();
  const { index } = useHabits();
  const color = habitColor(habit);
  const info = streakInfo(habit, index);
  const clean = daysClean(habit, index);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ params: { id: habit.id }, pathname: '/habit/[id]' })}
      style={({ pressed }) => [
        styles.card,
        styles.cardTop,
        { backgroundColor: colors.card, opacity: habit.is_active ? 1 : 0.55 },
        pressed && styles.pressed,
      ]}>
      <HabitTint color={color} />
      <HabitBadge color={color} icon={habitIcon(habit)} />
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
          {habit.title}
        </Text>
        <Text style={[styles.meta, { color: colors.muted }]}>
          Best {info.best} days · {info.runs.filter((run) => run.endedBy === 'slipped').length} slips
        </Text>
      </View>
      <View style={styles.streakBox}>
        <Text style={[styles.cleanValue, { color: colors.text }]}>{clean}</Text>
        <Text style={[styles.badgeCount, { color: colors.muted }]}>days clean</Text>
      </View>
    </Pressable>
  );
}

function HabitTint({ color }: { color: string }) {
  return <LinearGradient colors={[`${color}2E`, `${color}0A`]} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />;
}

function HabitBadge({ color, icon }: { color: string; icon: ReturnType<typeof habitIcon> }) {
  return (
    <View style={styles.icon}>
      <LinearGradient colors={[color, `${color}B3`]} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      <MaterialIcons color="#FFFFFF" name={icon} size={22} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  gap: {
    height: spacing.md,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  list: {
    marginTop: spacing.lg,
  },
  wideGrid: {
    columnGap: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  wideCell: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: radius.xl,
    gap: spacing.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
    padding: spacing.lg,
  },
  cardTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  icon: {
    alignItems: 'center',
    borderRadius: 15,
    overflow: 'hidden',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  meta: {
    fontSize: 12,
    marginTop: 3,
  },
  streakBox: {
    alignItems: 'flex-end',
  },
  streakRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  streakValue: {
    fontSize: 20,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  cleanValue: {
    fontSize: 26,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  badgeCount: {
    fontSize: 11,
    fontWeight: '600',
  },
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    alignItems: 'center',
    gap: 4,
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  dot: {
    alignItems: 'center',
    borderRadius: 11,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
});
