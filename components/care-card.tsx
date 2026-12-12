import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Badge, CardTitle, FeatureCard, tap } from '@/components/ui/feature';
import type { IconName } from '@/components/ui/primitives';
import { featureColors, spacing } from '@/constants/app-theme';
import { useCare } from '@/contexts/care-context';
import { usePreferences } from '@/contexts/preferences-context';
import { careStatus, CareRoutine, repeatText, sortByDue } from '@/lib/care';

/** One routine row with a round check button. Shared by the Today card and the care page. */
export function CareRow({ onPress, routine }: { onPress?: () => void; routine: CareRoutine }) {
  const { colors, resolvedColorScheme } = usePreferences();
  const { toggleDone } = useCare();
  const status = careStatus(routine);
  const { deep, main } = featureColors.care;
  const toneColor = status.tone === 'overdue' ? colors.danger : status.tone === 'due' ? main : colors.muted;

  return (
    <Pressable
      accessibilityHint={onPress ? 'Edit routine' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.icon, { backgroundColor: resolvedColorScheme === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.85)' }]}>
        <MaterialIcons color={status.doneToday ? colors.subtle : main} name={routine.icon as IconName} size={20} />
      </View>
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[styles.title, { color: status.doneToday ? colors.muted : colors.text }]}>
          {routine.title}
        </Text>
        <Text numberOfLines={1} style={[styles.meta, { color: colors.muted }]}>
          <Text style={{ color: toneColor, fontWeight: '700' }}>{status.label}</Text> · {repeatText(routine.interval_days)}
        </Text>
      </View>
      <Pressable
        accessibilityLabel={status.doneToday ? `Undo ${routine.title}` : `Mark ${routine.title} done`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: status.doneToday }}
        hitSlop={8}
        onPress={() => {
          tap();
          toggleDone(routine);
        }}
        style={[
          styles.check,
          status.doneToday ? { backgroundColor: deep, borderColor: deep } : { borderColor: status.tone === 'overdue' ? colors.danger : main },
        ]}>
        {status.doneToday ? <MaterialIcons color="#FFFFFF" name="check" size={18} /> : null}
      </Pressable>
    </Pressable>
  );
}

/** Today: the routines that need attention soonest. */
export function CareCard({ style }: { style?: StyleProp<ViewStyle> } = {}) {
  const { colors } = usePreferences();
  const { isLoading, routines } = useCare();
  const sorted = sortByDue(routines);
  const due = sorted.filter((routine) => {
    const status = careStatus(routine);
    return !status.doneToday && status.dueIn <= 0;
  }).length;
  const shown = sorted.slice(0, 4);

  return (
    <FeatureCard align="stretch" feature="care" style={style}>
      <Pressable accessibilityRole="button" onPress={() => router.push('/care')} style={styles.head}>
        <Badge feature="care" icon="spa" size={30} />
        <View style={styles.flex}>
          <CardTitle>SELF-CARE</CardTitle>
          <Text style={[styles.headValue, { color: colors.text }]}>
            {isLoading && routines.length === 0 ? '…' : due ? `${due} due now` : 'All caught up'}
          </Text>
        </View>
        <Text style={[styles.more, { color: featureColors.care.main }]}>{routines.length > shown.length ? `All ${routines.length}` : 'Manage'}</Text>
        <MaterialIcons color={featureColors.care.main} name="chevron-right" size={20} />
      </Pressable>
      {shown.map((routine) => (
        <CareRow key={routine.id} routine={routine} />
      ))}
      {!isLoading && routines.length === 0 ? (
        <Text style={[styles.meta, { color: colors.muted }]}>Add things like a haircut or cleaning your room.</Text>
      ) : null}
    </FeatureCard>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.8,
  },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: 2,
  },
  headValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  more: {
    fontSize: 13,
    fontWeight: '700',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 4,
  },
  icon: {
    alignItems: 'center',
    borderRadius: 12,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    fontSize: 12,
    marginTop: 2,
  },
  check: {
    alignItems: 'center',
    borderRadius: 15,
    borderWidth: 2,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
});
