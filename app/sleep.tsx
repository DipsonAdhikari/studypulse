import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SleepLogSheet } from '@/components/log-sheets';
import { BackButton } from '@/components/ui/back-button';
import { Badge, CardTitle, EmptyCard, FeatureCard, StatRow, TintStat } from '@/components/ui/feature';
import { Banner, IconButton, LoadingState, SectionHeader } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { featureColors, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { confirmAction } from '@/lib/confirm';
import { addDays, formatMinutes, formatRelativeDate, toDateKey, weekdayLabels } from '@/lib/date';
import { deleteSleep, fetchSleep, SleepLog, sleepMinutes } from '@/lib/habits-api';

const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export default function SleepScreen() {
  const { session } = useAuth();
  const { colors, resolvedColorScheme } = usePreferences();
  const [logs, setLogs] = useState<SleepLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<{ log: SleepLog | null } | null>(null);
  const userId = session?.user.id;

  const load = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) return;
      if (!options?.silent) setIsLoading(true);
      try {
        setLogs(await fetchSleep(userId, 60));
        setError('');
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load sleep.');
      } finally {
        setIsLoading(false);
      }
    },
    [userId],
  );

  useFocusRefresh(load);

  async function remove(log: SleepLog) {
    if (!userId || !(await confirmAction({ message: formatRelativeDate(log.log_date), title: 'Delete this night?' }))) return;
    await deleteSleep(userId, log.id).catch(() => undefined);
    load({ silent: true });
  }

  const week = logs.slice(0, 7);
  const average = week.length ? Math.round(week.reduce((sum, log) => sum + sleepMinutes(log), 0) / week.length) : null;
  const rated = week.filter((log) => log.quality);
  const quality = rated.length ? rated.reduce((sum, log) => sum + (log.quality ?? 0), 0) / rated.length : null;
  const trackColor = resolvedColorScheme === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)';
  const chart = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(new Date(), index - 6);
    const key = toDateKey(date);
    const log = logs.find((item) => item.log_date === key);
    return { isToday: index === 6, key, label: weekdayLabels[date.getDay()][0], minutes: log ? sleepMinutes(log) : 0 };
  });
  const today = logs.find((log) => log.log_date === toDateKey(new Date())) ?? null;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} onRefresh={() => load({ silent: true })}>
      <ScreenHeader
        left={<BackButton />}
        right={<IconButton accessibilityLabel="Log sleep" icon="add" onPress={() => setSheet({ log: today })} tone="primary" />}
        subtitle="A quick note each morning."
        title="Sleep"
      />
      {error ? <Banner actionLabel="Retry" message={error} onAction={() => load()} /> : null}

      {isLoading ? (
        <LoadingState text="Loading…" />
      ) : logs.length === 0 ? (
        <EmptyCard
          actionLabel="Log last night"
          feature="sleep"
          icon="bedtime"
          onAction={() => setSheet({ log: null })}
          text="Tap Sleep on Today at bedtime, or log a night here."
          title="No nights logged"
        />
      ) : (
        <>
          <FeatureCard align="stretch" feature="sleep">
            <View style={styles.heroTop}>
              <Badge feature="sleep" icon="bedtime" size={40} />
              <View style={styles.flex}>
                <CardTitle>LAST NIGHT</CardTitle>
                <Text style={[styles.heroValue, { color: colors.text }]}>{formatMinutes(sleepMinutes(logs[0]))}</Text>
              </View>
              <Text style={[styles.heroMeta, { color: colors.muted }]}>
                {clock.format(new Date(logs[0].bed_at))} → {clock.format(new Date(logs[0].wake_at))}
              </Text>
            </View>
            <View style={styles.chart}>
              {chart.map((night) => (
                <View key={night.key} style={styles.chartCol}>
                  <View style={[styles.chartTrack, { backgroundColor: trackColor }]}>
                    {night.minutes ? (
                      <LinearGradient
                        colors={[featureColors.sleep.main, featureColors.sleep.deep]}
                        style={[styles.chartBar, { height: `${Math.max(8, Math.min(1, night.minutes / 600) * 100)}%` }]}
                      />
                    ) : null}
                  </View>
                  <Text style={[styles.chartLabel, { color: night.isToday ? colors.text : colors.subtle }]}>{night.label}</Text>
                </View>
              ))}
            </View>
          </FeatureCard>

          <StatRow>
            <TintStat feature="sleep" icon="schedule" label="7-night avg" value={average === null ? '–' : formatMinutes(average)} />
            <TintStat feature="gold" icon="star" label="Avg quality" value={quality === null ? '–' : quality.toFixed(1)} />
          </StatRow>

          <SectionHeader title="Nights" />
          <FeatureCard align="stretch" feature="slate" style={styles.list}>
            {logs.map((log) => {
              const minutes = sleepMinutes(log);
              const short = minutes < 7 * 60;
              return (
                <Pressable key={log.id} onLongPress={() => remove(log)} onPress={() => setSheet({ log })} style={styles.row}>
                  <View style={[styles.rowIcon, { backgroundColor: short ? `${colors.warning}22` : `${featureColors.sleep.main}22` }]}>
                    <MaterialIcons color={short ? colors.warning : featureColors.sleep.main} name="bedtime" size={18} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>{formatMinutes(minutes)}</Text>
                    <Text style={[styles.rowMeta, { color: colors.muted }]}>
                      {formatRelativeDate(log.log_date)} · {clock.format(new Date(log.bed_at))} → {clock.format(new Date(log.wake_at))}
                    </Text>
                  </View>
                  {log.quality ? <Text style={[styles.stars, { color: featureColors.gold.main }]}>{'★'.repeat(log.quality)}</Text> : null}
                </Pressable>
              );
            })}
          </FeatureCard>
          <Text style={[styles.hint, { color: colors.subtle }]}>Tap a night to edit it, long-press to delete.</Text>
        </>
      )}

      <SleepLogSheet existing={sheet?.log ?? null} onClose={() => setSheet(null)} onSaved={() => load({ silent: true })} visible={!!sheet} />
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
    fontSize: 28,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  heroMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  chart: {
    flexDirection: 'row',
    gap: spacing.sm,
    height: 96,
    marginTop: spacing.sm,
  },
  chartCol: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  chartTrack: {
    alignSelf: 'stretch',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  chartBar: {
    borderRadius: 8,
    width: '100%',
  },
  chartLabel: {
    fontSize: 11,
    fontWeight: '700',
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
  stars: {
    fontSize: 12,
  },
  hint: {
    fontSize: 12,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
