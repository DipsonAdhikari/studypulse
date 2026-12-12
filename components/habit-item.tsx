import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/primitives';
import { Sheet } from '@/components/ui/sheet';
import { radius, spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';
import { formatTimeRange } from '@/lib/date';
import { CheckInStatus, DayItem, Habit, habitColor, habitIcon, ItemStatus, statusMeta } from '@/lib/habits';

export function useStatusColor() {
  const { colors } = usePreferences();

  return (status: ItemStatus) =>
    ({
      done: colors.success,
      late: colors.warning,
      missed: colors.danger,
      now: colors.primary,
      overdue: colors.danger,
      skipped: colors.subtle,
      slipped: colors.danger,
      upcoming: colors.subtle,
    })[status];
}

export const isFinished = (status: ItemStatus) => status === 'done' || status === 'late' || status === 'skipped';

/** A build habit on a day: tap the circle to tick, long-press for "late" or "skipped", tap the row for details. */
export function HabitRow({
  item,
  onCheck,
  onLongPress,
  onOpen,
  streak,
}: {
  item: DayItem;
  onCheck: () => void;
  onLongPress: () => void;
  onOpen: () => void;
  streak: number;
}) {
  const { colors } = usePreferences();
  const statusColor = useStatusColor();
  const color = habitColor(item.habit);
  const finished = isFinished(item.status);
  const tint = statusColor(item.status);
  const showStatus = item.status !== 'upcoming' && item.status !== 'done';

  return (
    <Pressable
      accessibilityHint="Opens habit details. Long-press for more check-in options."
      accessibilityRole="button"
      delayLongPress={300}
      onLongPress={onLongPress}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: item.status === 'now' ? colors.primarySoft : colors.card,
          borderColor: item.status === 'now' ? colors.primary : colors.border,
        },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.icon, { backgroundColor: `${color}22` }]}>
        <MaterialIcons color={color} name={habitIcon(item.habit)} size={22} />
      </View>

      <View style={styles.copy}>
        <Text numberOfLines={1} style={[styles.title, { color: finished ? colors.muted : colors.text }, item.status === 'skipped' && styles.strike]}>
          {item.habit.title}
        </Text>
        <View style={styles.meta}>
          {item.habit.start_time ? (
            <Text style={[styles.metaText, { color: colors.muted }]}>{formatTimeRange(item.habit.start_time, item.habit.end_time)}</Text>
          ) : null}
          {streak > 0 ? (
            <View style={styles.streak}>
              <MaterialIcons color="#F97316" name="local-fire-department" size={13} />
              <Text style={[styles.metaText, styles.streakText]}>{streak}</Text>
            </View>
          ) : null}
          {showStatus ? <Text style={[styles.metaText, { color: tint }]}>{statusMeta[item.status].label}</Text> : null}
        </View>
      </View>

      <Pressable
        accessibilityLabel={finished ? `Undo ${item.habit.title}` : `Mark ${item.habit.title} done`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: finished }}
        delayLongPress={300}
        hitSlop={10}
        onLongPress={onLongPress}
        onPress={onCheck}
        style={[styles.check, { backgroundColor: finished ? tint : 'transparent', borderColor: finished ? tint : colors.border }]}>
        {finished ? (
          <MaterialIcons color="#fff" name={item.status === 'skipped' ? 'remove' : item.status === 'late' ? 'schedule' : 'check'} size={20} />
        ) : null}
      </Pressable>
    </Pressable>
  );
}

/** A quit habit: big "days clean" counter, one tap to confirm today, and a gentle reset. */
export function QuitCard({
  cleanDays,
  habit,
  onConfirm,
  onOpen,
  onSlip,
  status,
}: {
  cleanDays: number;
  habit: Habit;
  onConfirm: () => void;
  onOpen: () => void;
  onSlip: () => void;
  status: ItemStatus;
}) {
  const { colors } = usePreferences();
  const color = habitColor(habit);
  const confirmed = status === 'done';
  const slipped = status === 'slipped';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.quit, { backgroundColor: colors.card, borderColor: colors.border }, pressed && styles.pressed]}>
      <View style={styles.quitTop}>
        <View style={[styles.icon, { backgroundColor: `${color}22` }]}>
          <MaterialIcons color={color} name={habitIcon(habit)} size={22} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.quitLabel, { color: colors.muted }]}>Quitting</Text>
          <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
            {habit.title}
          </Text>
        </View>
        <View style={styles.quitCount}>
          <Text style={[styles.quitDays, { color: colors.text }]}>{cleanDays}</Text>
          <Text style={[styles.quitDaysLabel, { color: colors.muted }]}>{cleanDays === 1 ? 'day clean' : 'days clean'}</Text>
        </View>
      </View>

      <View style={styles.quitActions}>
        {slipped ? (
          <Text style={[styles.quitNote, { color: colors.muted }]}>Fresh start today. You’ve got this.</Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={onConfirm}
            style={({ pressed }) => [
              styles.confirm,
              { backgroundColor: confirmed ? colors.successSoft : colors.primary },
              pressed && styles.pressed,
            ]}>
            <MaterialIcons color={confirmed ? colors.success : colors.onPrimary} name={confirmed ? 'check-circle' : 'shield'} size={18} />
            <Text style={[styles.confirmText, { color: confirmed ? colors.success : colors.onPrimary }]}>
              {confirmed ? 'Clean today ✓' : 'I stayed clean today'}
            </Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onSlip} style={styles.slip}>
          <Text style={[styles.slipText, { color: slipped ? colors.primary : colors.muted }]}>{slipped ? 'Undo' : 'I slipped'}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

/** Long-press options for a build habit. */
export function CheckInSheet({
  item,
  onClose,
  onSelect,
}: {
  item: DayItem | null;
  onClose: () => void;
  onSelect: (status: CheckInStatus | null) => void;
}) {
  const { colors } = usePreferences();
  const options: { icon: 'check-circle' | 'schedule' | 'do-not-disturb-on'; label: string; status: CheckInStatus; tint: string }[] = [
    { icon: 'check-circle', label: 'Done, on time', status: 'done', tint: colors.success },
    { icon: 'schedule', label: 'Done, but late', status: 'late', tint: colors.warning },
    { icon: 'do-not-disturb-on', label: 'Skipped today', status: 'skipped', tint: colors.danger },
  ];

  return (
    <Sheet onClose={onClose} subtitle="How did it go today?" title={item?.habit.title ?? ''} visible={!!item}>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = item?.completion?.status === option.status;
          return (
            <Pressable
              key={option.status}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(option.status)}
              style={({ pressed }) => [
                styles.option,
                { backgroundColor: selected ? `${option.tint}22` : colors.elevated, borderColor: selected ? option.tint : 'transparent' },
                pressed && styles.pressed,
              ]}>
              <MaterialIcons color={option.tint} name={option.icon} size={24} />
              <Text style={[styles.optionText, { color: colors.text }]}>{option.label}</Text>
              {selected ? <MaterialIcons color={option.tint} name="check" size={20} /> : null}
            </Pressable>
          );
        })}
      </View>
      {item?.completion ? <Button icon="undo" label="Clear" onPress={() => onSelect(null)} variant="ghost" /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.75,
  },
  row: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  icon: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  meta: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  metaText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  streak: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 1,
  },
  streakText: {
    color: '#F97316',
  },
  check: {
    alignItems: 'center',
    borderRadius: 17,
    borderWidth: 2,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  quit: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.lg,
  },
  quitTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  quitLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  quitCount: {
    alignItems: 'flex-end',
  },
  quitDays: {
    fontSize: 30,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    lineHeight: 34,
  },
  quitDaysLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  quitActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  quitNote: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  confirm: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 11,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '800',
  },
  slip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  slipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  options: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
});
