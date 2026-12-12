import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { CareRow } from '@/components/care-card';
import { CareFormSheet } from '@/components/care-form';
import { BackButton } from '@/components/ui/back-button';
import { EmptyCard, FeatureCard, tap } from '@/components/ui/feature';
import { Banner, IconButton, IconName, LoadingState, SectionHeader } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { featureColors, radius, spacing } from '@/constants/app-theme';
import { useCare } from '@/contexts/care-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useFocusRefresh } from '@/hooks/use-focus-refresh';
import { CareRoutine, repeatText, sortByDue, suggestedRoutines } from '@/lib/care';

export default function CareScreen() {
  const { colors } = usePreferences();
  const { add, error, isLoading, refresh, routines } = useCare();
  const [form, setForm] = useState<{ routine: CareRoutine | null } | null>(null);

  useFocusRefresh(useCallback(() => refresh(), [refresh]));

  const titles = new Set(routines.map((routine) => routine.title.toLowerCase()));
  const suggestions = suggestedRoutines.filter((item) => !titles.has(item.title.toLowerCase()));

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} onRefresh={refresh}>
      <ScreenHeader
        left={<BackButton />}
        right={<IconButton accessibilityLabel="Add routine" icon="add" onPress={() => setForm({ routine: null })} tone="primary" />}
        subtitle="Things that come back every few days."
        title="Self-care"
      />
      {error ? <Banner actionLabel="Retry" message={error} onAction={refresh} /> : null}

      {isLoading && routines.length === 0 ? (
        <LoadingState text="Loading…" />
      ) : routines.length === 0 ? (
        <EmptyCard
          actionLabel="Add routine"
          feature="care"
          icon="spa"
          onAction={() => setForm({ routine: null })}
          text="Haircut monthly, nails weekly, a shower every day…"
          title="No routines yet"
        />
      ) : (
        <FeatureCard align="stretch" feature="care" style={styles.list}>
          {sortByDue(routines).map((routine) => (
            <CareRow key={routine.id} onPress={() => setForm({ routine })} routine={routine} />
          ))}
        </FeatureCard>
      )}
      {routines.length > 0 ? <Text style={[styles.hint, { color: colors.subtle }]}>Tap the circle when you’ve done it. Tap a row to edit.</Text> : null}

      {suggestions.length > 0 ? (
        <>
          <SectionHeader title="Quick add" />
          <View style={styles.suggestions}>
            {suggestions.map((item) => (
              <Pressable
                key={item.title}
                accessibilityLabel={`Add ${item.title}`}
                onPress={() => {
                  tap();
                  add([item]).catch(() => undefined);
                }}
                style={({ pressed }) => [styles.suggestion, { backgroundColor: colors.card, borderColor: colors.border }, pressed && styles.pressed]}>
                <MaterialIcons color={featureColors.care.main} name={item.icon as IconName} size={18} />
                <View>
                  <Text style={[styles.suggestionTitle, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.suggestionMeta, { color: colors.muted }]}>{repeatText(item.interval_days)}</Text>
                </View>
                <MaterialIcons color={colors.subtle} name="add" size={18} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <CareFormSheet onClose={() => setForm(null)} routine={form?.routine ?? null} visible={!!form} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.75,
  },
  list: {
    gap: spacing.sm,
  },
  hint: {
    fontSize: 12,
    textAlign: 'center',
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  suggestion: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  suggestionMeta: {
    fontSize: 11,
  },
});
