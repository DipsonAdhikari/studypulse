import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Badge, CardTitle, EmptyCard, FeatureCard, GradientButton, tap } from '@/components/ui/feature';
import { LoadingState } from '@/components/ui/primitives';
import { featureColors, radius, spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';
import { useFocusRefresh } from '@/hooks/use-focus-refresh';
import { addDays, formatMinutes, weekdayLabels } from '@/lib/date';
import { canReadDeviceUsage, hasUsagePermission, openUsageSettings, UsageReport, usageReport } from '@/lib/screen-time';
import { AppCategory } from '@/modules/usage-stats';

export const categoryMeta: Record<AppCategory, { color: string; label: string }> = {
  video: { color: '#EF4444', label: 'Video' },
  social: { color: '#3B82F6', label: 'Social' },
  game: { color: '#8B5CF6', label: 'Games' },
  audio: { color: '#22C55E', label: 'Music' },
  productivity: { color: '#14B8A6', label: 'Productivity' },
  news: { color: '#F59E0B', label: 'News' },
  image: { color: '#EC4899', label: 'Photos' },
  maps: { color: '#0EA5E9', label: 'Maps' },
  other: { color: '#94A3B8', label: 'Other' },
};

/** Last report, shown instantly while a fresh one is read (reading 8 days of usage takes a moment). */
let cached: UsageReport | null = null;

/** Compact screen-time card at the top of Insights; tap to expand the chart, categories and trends. */
export function ScreenTimeInsight() {
  const { colors, dailyScreenLimitMinutes, resolvedColorScheme } = usePreferences();
  const [report, setReport] = useState<UsageReport | null>(cached);
  const [allowed, setAllowed] = useState(hasUsagePermission());
  const [loading, setLoading] = useState(!cached);
  const [open, setOpen] = useState(false);
  const supported = canReadDeviceUsage();

  const load = useCallback(async () => {
    const ok = hasUsagePermission();
    setAllowed(ok);
    if (supported && ok) {
      const next = await usageReport().catch(() => null);
      if (next) {
        cached = next;
        setReport(next);
      }
    }
    setLoading(false);
  }, [supported]);

  useFocusRefresh(load);

  if (!supported) return null;

  if (!allowed) {
    return (
      <EmptyCard
        actionLabel="Allow usage access"
        feature="screen"
        icon="hourglass-top"
        onAction={openUsageSettings}
        text="Compare today with yesterday and your week: games, videos, social and more."
        title="See where your day goes"
      />
    );
  }

  if (loading || !report) {
    return (
      <FeatureCard feature="screen">
        <LoadingState text="Reading screen time…" />
      </FeatureCard>
    );
  }

  const total = report.todayTotal;
  const diff = report.yesterday !== null ? total - report.yesterday : null;
  const over = total > dailyScreenLimitMinutes;
  const chipBg = resolvedColorScheme === 'dark' ? 'rgba(255,255,255,0.07)' : '#FFFFFF';

  const categories = new Map<AppCategory, number>();
  for (const app of report.today) categories.set(app.category, (categories.get(app.category) ?? 0) + app.minutes);
  const split = [...categories.entries()].sort((a, b) => b[1] - a[1]);

  const bars = [...report.week].reverse().concat(total);
  const barMax = Math.max(1, ...bars.map((value) => value ?? 0));

  return (
    <FeatureCard
      align="stretch"
      feature="screen"
      onPress={() => {
        tap();
        setOpen((value) => !value);
      }}>
      <View style={styles.headRow}>
        <Badge feature="screen" icon="hourglass-top" size={40} />
        <View style={styles.flex}>
          <CardTitle>SCREEN TIME TODAY</CardTitle>
          <Text style={[styles.big, { color: over ? colors.danger : colors.text }]}>{formatMinutes(total)}</Text>
        </View>
        {diff !== null ? (
          <View style={[styles.diff, { backgroundColor: chipBg }]}>
            <MaterialIcons color={diff > 0 ? colors.danger : colors.success} name={diff > 0 ? 'arrow-upward' : 'arrow-downward'} size={14} />
            <Text style={[styles.diffText, { color: diff > 0 ? colors.danger : colors.success }]}>{formatMinutes(Math.abs(diff))}</Text>
          </View>
        ) : null}
        <MaterialIcons color={colors.subtle} name={open ? 'expand-less' : 'expand-more'} size={24} />
      </View>

      {split.length > 0 ? (
        <View style={[styles.stack, { backgroundColor: chipBg }]}>
          {split.map(([category, minutes]) => (
            <View key={category} style={{ backgroundColor: categoryMeta[category].color, flex: minutes }} />
          ))}
        </View>
      ) : null}

      <Text style={[styles.sub, { color: colors.muted }]}>
        {over ? `${formatMinutes(total - dailyScreenLimitMinutes)} over` : `${formatMinutes(dailyScreenLimitMinutes - total)} left of`} your{' '}
        {formatMinutes(dailyScreenLimitMinutes)} limit
        {diff !== null ? ` · ${diff > 0 ? 'more' : 'less'} than yesterday` : ''}
      </Text>

      {open ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.details}>
          <View style={styles.chart}>
            {bars.map((value, i) => {
              const date = addDays(new Date(), i - 7);
              const isToday = i === bars.length - 1;
              return (
                <View key={i} style={styles.barCol}>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.bar,
                        {
                          backgroundColor: isToday ? (over ? colors.danger : featureColors.screen.main) : chipBg,
                          height: `${Math.max(4, ((value ?? 0) / barMax) * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barLabel, { color: isToday ? colors.text : colors.muted }]}>
                    {isToday ? 'Now' : weekdayLabels[date.getDay()].slice(0, 2)}
                  </Text>
                </View>
              );
            })}
          </View>
          <Text style={[styles.hint, { color: colors.muted }]}>Each day up to this time</Text>

          <View style={styles.legend}>
            {split.map(([category, minutes]) => (
              <View key={category} style={[styles.legendItem, { backgroundColor: chipBg }]}>
                <View style={[styles.legendDot, { backgroundColor: categoryMeta[category].color }]} />
                <Text style={[styles.legendText, { color: colors.text }]}>{categoryMeta[category].label}</Text>
                <Text style={[styles.legendValue, { color: colors.muted }]}>{formatMinutes(minutes)}</Text>
              </View>
            ))}
          </View>

          {report.trends.map((trend) => (
            <View key={trend.text} style={styles.trendRow}>
              <MaterialIcons
                color={trend.icon === 'trending-up' ? colors.danger : trend.icon === 'trending-down' ? colors.success : colors.muted}
                name={trend.icon}
                size={18}
              />
              <Text style={[styles.trend, { color: colors.text }]}>{trend.text}</Text>
            </View>
          ))}

          <GradientButton compact feature="screen" icon="tune" label="Apps & limits" onPress={() => router.push('/screen-time')} />
        </Animated.View>
      ) : null}
    </FeatureCard>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  headRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  big: {
    fontSize: 28,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  diff: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  diffText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  stack: {
    borderRadius: 5,
    flexDirection: 'row',
    gap: 2,
    height: 10,
    overflow: 'hidden',
  },
  sub: {
    fontSize: 12,
  },
  details: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  chart: {
    flexDirection: 'row',
    gap: 6,
    height: 84,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  barTrack: {
    flex: 1,
    justifyContent: 'flex-end',
    width: '78%',
  },
  bar: {
    borderRadius: 4,
    width: '100%',
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  hint: {
    fontSize: 11,
    marginTop: -6,
    textAlign: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  legendItem: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  legendDot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '700',
  },
  legendValue: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  trendRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  trend: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
