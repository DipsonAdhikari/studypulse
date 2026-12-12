import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RunLogSheet } from '@/components/log-sheets';
import { BackButton } from '@/components/ui/back-button';
import { Badge, CardTitle, EmptyCard, FeatureCard, StatRow, TintStat } from '@/components/ui/feature';
import { Banner, IconButton, LoadingState, SectionHeader } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { featureColors, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { confirmAction } from '@/lib/confirm';
import { addDays, formatMinutes, formatRelativeDate, toDateKey } from '@/lib/date';
import { deleteRun, fetchRuns, formatPace, RunLog } from '@/lib/habits-api';

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

export default function RunsScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const { habits } = useHabits();
  const [runs, setRuns] = useState<RunLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [logOpen, setLogOpen] = useState(false);
  const userId = session?.user.id;
  const runHabit = habits.find((habit) => habit.log_kind === 'run' && habit.is_active) ?? null;

  const load = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) return;
      if (!options?.silent) setIsLoading(true);
      try {
        setRuns(await fetchRuns(userId));
        setError('');
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load runs.');
      } finally {
        setIsLoading(false);
      }
    },
    [userId],
  );

  useFocusRefresh(load);

  async function remove(run: RunLog) {
    if (!userId || !(await confirmAction({ message: `${run.distance_km} km, ${formatRelativeDate(run.log_date)}`, title: 'Delete this run?' }))) return;
    await deleteRun(userId, run.id).catch(() => undefined);
    load({ silent: true });
  }

  const weekStart = toDateKey(addDays(new Date(), -6));
  const thisWeek = runs.filter((run) => run.log_date >= weekStart);
  const km = (list: RunLog[]) => list.reduce((sum, run) => sum + run.distance_km, 0);
  const minutes = (list: RunLog[]) => list.reduce((sum, run) => sum + run.duration_min, 0);
  const steps = (list: RunLog[]) => list.reduce((sum, run) => sum + (run.steps ?? 0), 0);
  const longest = runs.reduce<RunLog | null>((best, run) => (!best || run.distance_km > best.distance_km ? run : best), null);
  const fastest = runs
    .filter((run) => run.distance_km >= 1)
    .reduce<RunLog | null>((best, run) => (!best || run.duration_min / run.distance_km < best.duration_min / best.distance_km ? run : best), null);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} onRefresh={() => load({ silent: true })}>
      <ScreenHeader
        left={<BackButton />}
        right={<IconButton accessibilityLabel="Log a run" icon="add" onPress={() => setLogOpen(true)} tone="primary" />}
        subtitle="Time, steps and distance."
        title="Runs"
      />
      {error ? <Banner actionLabel="Retry" message={error} onAction={() => load()} /> : null}

      {isLoading ? (
        <LoadingState text="Loading…" />
      ) : runs.length === 0 ? (
        <EmptyCard
          actionLabel="Log a run"
          feature="jog"
          icon="directions-run"
          onAction={() => setLogOpen(true)}
          text="Tap Jog on Today to start and stop, or log one here."
          title="No runs yet"
        />
      ) : (
        <>
          <FeatureCard align="stretch" feature="jog">
            <View style={styles.heroTop}>
              <Badge feature="jog" icon="directions-run" size={40} />
              <View style={styles.flex}>
                <CardTitle>LAST 7 DAYS</CardTitle>
                <Text style={[styles.heroValue, { color: colors.text }]}>
                  {thisWeek.length} run{thisWeek.length === 1 ? '' : 's'}
                </Text>
              </View>
              <View style={styles.heroSide}>
                <Text style={[styles.heroSideValue, { color: colors.text }]}>{formatMinutes(Math.round(minutes(thisWeek)))}</Text>
                <Text style={[styles.heroSideLabel, { color: colors.muted }]}>
                  {steps(thisWeek) ? `${steps(thisWeek).toLocaleString()} steps` : `${km(thisWeek).toFixed(1)} km`}
                </Text>
              </View>
            </View>
          </FeatureCard>
          <StatRow>
            <TintStat feature="jog" icon="flag" label="Runs" value={String(runs.length)} />
            <TintStat feature="water" icon="straighten" label="Total" value={`${km(runs).toFixed(1)} km`} />
            <TintStat feature="gold" icon="speed" label="Best pace" value={fastest ? formatPace(fastest.distance_km, fastest.duration_min) : '–'} />
          </StatRow>
          {longest && longest.distance_km ? (
            <Text style={[styles.hint, styles.longest, { color: colors.muted }]}>
              Longest: {longest.distance_km} km, {formatRelativeDate(longest.log_date)}
            </Text>
          ) : null}

          <SectionHeader title="All runs" />
          <FeatureCard align="stretch" feature="slate" style={styles.list}>
            {runs.map((run) => (
              <Pressable key={run.id} onLongPress={() => remove(run)} style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: `${featureColors.jog.main}22` }]}>
                  <MaterialIcons color={featureColors.jog.main} name="directions-run" size={18} />
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>
                    {[run.distance_km ? `${run.distance_km} km` : null, formatMinutes(Math.round(run.duration_min)), run.steps ? `${run.steps.toLocaleString()} steps` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.muted }]}>
                    {formatRelativeDate(run.log_date)}
                    {run.started_at && run.ended_at ? ` · ${clock.format(new Date(run.started_at))}–${clock.format(new Date(run.ended_at))}` : ''}
                    {run.distance_km ? ` · ${formatPace(run.distance_km, run.duration_min)}` : ''}
                    {run.note ? ` · ${run.note}` : ''}
                  </Text>
                </View>
              </Pressable>
            ))}
          </FeatureCard>
          <Text style={[styles.hint, { color: colors.subtle }]}>Long-press a run to delete it.</Text>
        </>
      )}

      <RunLogSheet
        dateKey={toDateKey(new Date())}
        habitId={runHabit?.id ?? null}
        onClose={() => setLogOpen(false)}
        onSaved={() => load({ silent: true })}
        visible={logOpen}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  heroValue: {
    fontSize: 26,
    fontWeight: '800',
  },
  heroSide: {
    alignItems: 'flex-end',
  },
  heroSideValue: {
    fontSize: 17,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  heroSideLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  longest: {
    marginBottom: spacing.sm,
    marginTop: 0,
  },
  rowIcon: {
    alignItems: 'center',
    borderRadius: 12,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  list: {
    gap: spacing.md,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  hint: {
    fontSize: 12,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
