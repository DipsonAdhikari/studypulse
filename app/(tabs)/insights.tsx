import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Href, router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenTimeInsight } from '@/components/screen-time-insight';
import { Badge, EmptyCard, FeatureCard, StatRow, TintStat } from '@/components/ui/feature';
import { IconName, LoadingState, SectionHeader, SegmentedControl } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { FeatureName, featureColors, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useFocusRefresh } from '@/hooks/use-focus-refresh';
import { formatMinutes, parseDateKey } from '@/lib/date';
import { fetchFocusMinutes } from '@/lib/habits-api';
import { useWideWeb } from '@/hooks/use-wide-web';
import { dailyRates, daysClean, earnedBadges, habitColor, habitIcon, streakInfo } from '@/lib/habits';

type Range = '7' | '30';

export default function InsightsScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const { habits, index, isLoading, refresh } = useHabits();
  const [range, setRange] = useState<Range>('7');
  const isWideWeb = useWideWeb();
  const [focus, setFocus] = useState<Map<string, number>>(new Map());
  const days = Number(range);
  const userId = session?.user.id;

  const loadFocus = useCallback(async () => {
    if (!userId) return;
    setFocus(await fetchFocusMinutes(userId, 30).catch(() => new Map<string, number>()));
  }, [userId]);

  useFocusRefresh(useCallback(() => loadFocus(), [loadFocus]));

  const active = useMemo(() => habits.filter((habit) => habit.is_active), [habits]);
  const rates = useMemo(() => dailyRates(active, index, days), [active, days, index]);
  const streaks = useMemo(
    () =>
      active
        .filter((habit) => habit.kind === 'build')
        .map((habit) => ({ habit, info: streakInfo(habit, index) }))
        .sort((a, b) => b.info.current - a.info.current || b.info.best - a.info.best),
    [active, index],
  );
  const quits = useMemo(
    () => active.filter((habit) => habit.kind === 'quit').map((habit) => ({ clean: daysClean(habit, index), habit, info: streakInfo(habit, index) })),
    [active, index],
  );

  const counted = rates.reduce((sum, day) => sum + day.counted, 0);
  const done = rates.reduce((sum, day) => sum + day.done, 0);
  const average = counted ? Math.round((done / counted) * 100) : null;
  const badgeCount = [...streaks, ...quits].reduce((sum, item) => sum + earnedBadges(item.info.best).length, 0);
  const focusTotal = rates.reduce((sum, day) => sum + (focus.get(day.dateKey) ?? 0), 0);
  const perfectDays = rates.filter((day) => day.counted > 0 && day.done === day.counted).length;

  return (
    <Screen onRefresh={() => Promise.all([refresh({ silent: true }), loadFocus()])}>
      <ScreenHeader subtitle="Your phone, your habits, your trends." title="Insights" />
      {/* Screen time is phone-only: the website leaves it out. */}
      {Platform.OS === 'web' ? null : <ScreenTimeInsight />}

      {isLoading ? (
        <LoadingState text="Crunching numbers…" />
      ) : habits.length === 0 ? (
        <EmptyCard
          actionLabel="Add a habit"
          centered={isWideWeb}
          feature="habits"
          icon="insights"
          onAction={() => router.navigate('/habits')}
          text="Tick a few habits and your streaks, badges and trends show up here."
          title="Nothing to show yet"
        />
      ) : (
        <>
          <SegmentedControl
            onChange={setRange}
            options={[
              { label: 'Last 7 days', value: '7' },
              { label: 'Last 30 days', value: '30' },
            ]}
            value={range}
          />

          <View style={styles.stats}>
            <StatRow>
              <TintStat feature="habits" icon="check-circle" label="Completion" value={average === null ? '–' : `${average}%`} />
              <TintStat feature="gold" icon="star" label="Perfect days" value={String(perfectDays)} />
              <TintStat feature="focus" icon="timer" label="Focus" value={formatMinutes(focusTotal)} />
            </StatRow>
          </View>

          <SectionHeader title="Daily completion" />
          <FeatureCard align="stretch" feature="habits">
            <View style={styles.chart}>
              {rates.map((day) => {
                const date = parseDateKey(day.dateKey);
                const showLabel = days === 7 || (date?.getDate() ?? 0) % 5 === 1;
                return (
                  <View
                    key={day.dateKey}
                    accessibilityLabel={`${day.dateKey}: ${day.rate === null ? 'nothing scheduled' : `${day.done} of ${day.counted}`}`}
                    style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.bar,
                          {
                            backgroundColor: day.rate === 1 ? featureColors.gold.main : featureColors.habits.main,
                            borderRadius: days === 7 ? 4 : 2,
                            height: `${Math.max(3, (day.rate ?? 0) * 100)}%`,
                            opacity: day.rate === null ? 0.15 : 1,
                          },
                        ]}
                      />
                    </View>
                    <Text numberOfLines={1} style={[styles.barLabel, { color: colors.subtle }]}>
                      {showLabel && date ? (days === 7 ? date.toLocaleDateString(undefined, { weekday: 'narrow' }) : date.getDate()) : ' '}
                    </Text>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.chartHint, { color: colors.muted }]}>Share of scheduled habits done · gold is a perfect day</Text>
          </FeatureCard>

          {/* Website on a wide screen: streaks and quit habits side by side. */}
          <View style={isWideWeb && styles.wideRow}>
            <View style={isWideWeb && styles.wideCol}>
              {streaks.length > 0 ? (
                <>
                  <SectionHeader title="Streaks" />
                  <FeatureCard align="stretch" feature="gold" style={styles.list}>
                    {streaks.map(({ habit, info }) => (
                      <HabitLine
                        key={habit.id}
                        color={habitColor(habit)}
                        icon={habitIcon(habit)}
                        meta={`Best ${info.best} · ${info.totalDue ? Math.round((info.totalDone / info.totalDue) * 100) : 0}% overall`}
                        onPress={() => router.push({ params: { id: habit.id }, pathname: '/habit/[id]' })}
                        title={habit.title}
                        value={info.current}
                        valueLabel="🔥"
                      />
                    ))}
                  </FeatureCard>
                </>
              ) : null}
            </View>
            <View style={isWideWeb && styles.wideCol}>
              {quits.length > 0 ? (
                <>
                  <SectionHeader title="Breaking free" />
                  <FeatureCard align="stretch" feature="focus" style={styles.list}>
                    {quits.map(({ clean, habit, info }) => (
                      <HabitLine
                        key={habit.id}
                        color={habitColor(habit)}
                        icon={habitIcon(habit)}
                        meta={`Best ${info.best} days · ${info.runs.filter((run) => run.endedBy === 'slipped').length} slips`}
                        onPress={() => router.push({ params: { id: habit.id }, pathname: '/habit/[id]' })}
                        title={habit.title}
                        value={clean}
                        valueLabel="days"
                      />
                    ))}
                  </FeatureCard>
                </>
              ) : null}
            </View>
          </View>

          <FeatureCard align="stretch" feature="gold" style={styles.badgeCard}>
            <Badge feature="gold" icon="emoji-events" size={44} />
            <View style={styles.flex}>
              <Text style={[styles.badgeTitle, { color: colors.text }]}>
                {badgeCount} badge{badgeCount === 1 ? '' : 's'} earned
              </Text>
              <Text style={[styles.meta, { color: colors.muted }]}>Open a habit to see what’s next.</Text>
            </View>
          </FeatureCard>
        </>
      )}

      <SectionHeader title="Logs & tools" />
      <View style={[styles.links, isWideWeb && styles.linksWide]}>
        {Platform.OS === 'web' ? null : <LinkTile feature="screen" href="/screen-time" icon="phone-android" label="Screen time" />}
        <LinkTile feature="sleep" href="/sleep" icon="bedtime" label="Sleep" />
        <LinkTile feature="jog" href="/runs" icon="directions-run" label="Runs" />
        <LinkTile feature="todo" href="/todos" icon="checklist" label="To-do" />
      </View>
    </Screen>
  );
}

function HabitLine({
  color,
  icon,
  meta,
  onPress,
  title,
  value,
  valueLabel,
}: {
  color: string;
  icon: IconName;
  meta: string;
  onPress: () => void;
  title: string;
  value: number;
  valueLabel: string;
}) {
  const { colors } = usePreferences();
  return (
    <Pressable onPress={onPress} style={styles.line}>
      <View style={[styles.lineIcon, { backgroundColor: `${color}22` }]}>
        <MaterialIcons color={color} name={icon} size={20} />
      </View>
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[styles.lineTitle, { color: colors.text }]}>
          {title}
        </Text>
        <Text style={[styles.meta, { color: colors.muted }]}>{meta}</Text>
      </View>
      <Text style={[styles.lineValue, { color: colors.text }]}>
        {value} <Text style={[styles.meta, { color: colors.muted }]}>{valueLabel}</Text>
      </Text>
    </Pressable>
  );
}

function LinkTile({ feature, href, icon, label }: { feature: FeatureName; href: Href; icon: IconName; label: string }) {
  const { colors } = usePreferences();
  // Wide website: the tiles share one row, evenly.
  const isWideWeb = useWideWeb();
  return (
    <FeatureCard feature={feature} onPress={() => router.push(href)} style={[styles.tile, isWideWeb && styles.tileWide]}>
      <Badge feature={feature} icon={icon} size={40} />
      <Text style={[styles.tileLabel, { color: colors.text }]}>{label}</Text>
    </FeatureCard>
  );
}

const styles = StyleSheet.create({
  wideRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  wideCol: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  stat: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: spacing.md,
  },
  statValue: {
    fontSize: 19,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  chart: {
    flexDirection: 'row',
    gap: 3,
    height: 130,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  barTrack: {
    flex: 1,
    justifyContent: 'flex-end',
    width: '80%',
  },
  bar: {
    width: '100%',
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  chartHint: {
    fontSize: 12,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  list: {
    gap: spacing.md,
  },
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  lineIcon: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  lineTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  lineValue: {
    fontSize: 18,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
    fontWeight: '500',
  },
  badgeCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  badgeTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  linksWide: {
    columnGap: spacing.lg,
    flexWrap: 'nowrap',
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  tile: {
    marginBottom: 0,
    paddingVertical: spacing.lg,
    width: '48.5%',
  },
  tileWide: {
    flex: 1,
    minHeight: 150,
    justifyContent: 'center',
    width: 'auto',
  },
  tileLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
});
