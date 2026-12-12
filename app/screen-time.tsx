import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '@/components/ui/back-button';
import { Badge, CardTitle, EmptyCard, FeatureCard, GradientBar } from '@/components/ui/feature';
import { Banner, Button, LoadingState, ProgressBar, SectionHeader, Stepper } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { featureColors, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { addDays, formatMinutes, toDateKey, weekdayLabels } from '@/lib/date';
import {
  canReadDeviceUsage,
  dayTotal,
  fetchScreenTime,
  hasUsagePermission,
  notifyLimitBreaches,
  openUsageSettings,
  overLimits,
  readDeviceUsage,
  screenVerdict,
  ScreenTimeEntry,
  TOTAL_KEY,
  upsertScreenTime,
  watchedApp,
} from '@/lib/screen-time';
import { registerScreenTimeTask } from '@/lib/screen-time-task';

type AppRow = { key: string; label: string; limit: number | undefined; minutes: number };

export default function ScreenTimeScreen() {
  const { session } = useAuth();
  const { appLimits, colors, dailyScreenLimitMinutes, updatePreferences } = usePreferences();
  const [today, setToday] = useState<ScreenTimeEntry[]>([]);
  const [history, setHistory] = useState<ScreenTimeEntry[]>([]);
  const [permitted, setPermitted] = useState(hasUsagePermission());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<AppRow | null>(null);
  const supported = canReadDeviceUsage();
  const userId = session?.user.id;

  const load = useCallback(
    async (options?: LoadOptions) => {
      const allowed = hasUsagePermission();
      setPermitted(allowed);
      if (!options?.silent) setIsLoading(true);
      try {
        if (supported && allowed) {
          const rows = await readDeviceUsage();
          setToday(rows);
          notifyLimitBreaches(overLimits(rows, appLimits, dailyScreenLimitMinutes), toDateKey(new Date())).catch(() => undefined);
          registerScreenTimeTask().catch(() => undefined);
          if (userId) await upsertScreenTime(userId, rows).catch(() => undefined);
        }
        if (userId) setHistory(await fetchScreenTime(userId, 7));
        setError('');
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not read screen time.');
      } finally {
        setIsLoading(false);
      }
    },
    [appLimits, dailyScreenLimitMinutes, supported, userId],
  );

  useFocusRefresh(load);

  const total = today.find((row) => row.app_key === TOTAL_KEY)?.minutes ?? null;
  const verdict = screenVerdict(total, dailyScreenLimitMinutes);
  const apps: AppRow[] = today
    .filter((row) => row.app_key !== TOTAL_KEY && row.minutes > 0)
    .map((row) => ({ key: row.app_key, label: row.app_label, limit: appLimits[row.app_key], minutes: row.minutes }))
    .sort((a, b) => b.minutes - a.minutes);
  // Apps with a limit that haven't been opened today still deserve a row.
  for (const [key, limit] of Object.entries(appLimits)) {
    if (!apps.some((app) => app.key === key)) apps.push({ key, label: watchedApp(key)?.label ?? key, limit, minutes: 0 });
  }
  const limited = apps.filter((app) => app.limit);
  const others = apps.filter((app) => !app.limit).slice(0, 12);

  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(new Date(), i - 6);
    const key = toDateKey(date);
    return { key, label: weekdayLabels[date.getDay()].slice(0, 1), minutes: i === 6 && total !== null ? total : dayTotal(history, key) };
  });
  const weekMax = Math.max(dailyScreenLimitMinutes, ...week.map((day) => day.minutes ?? 0));

  async function saveLimit(key: string, limit: number) {
    const next = { ...appLimits };
    if (limit > 0) next[key] = limit;
    else delete next[key];
    await updatePreferences({ appLimits: next });
    setEditing(null);
  }

  const verdictColor = verdict?.level === 'high' ? colors.danger : verdict?.level === 'ok' ? colors.warning : colors.success;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} onRefresh={() => load({ silent: true })}>
      <ScreenHeader left={<BackButton />} subtitle="Limits nudge you when an app eats your day." title="Screen time" />
      {error ? <Banner message={error} /> : null}

      {!supported ? (
        <Banner message="Reading usage needs the installed Android app. Limits you set here still sync." tone="info" />
      ) : !permitted ? (
        <EmptyCard
          actionLabel="Open settings"
          feature="screen"
          icon="lock-open"
          onAction={openUsageSettings}
          text="Turn on usage access for Routinely, then come back. It stays on your phone and account."
          title="Allow usage access"
        />
      ) : null}

      {isLoading ? (
        <LoadingState text="Reading usage…" />
      ) : (
        <>
          {total !== null ? (
            <FeatureCard align="stretch" feature="screen">
              <View style={styles.totalHead}>
                <Badge feature="screen" icon="smartphone" size={40} />
                <View style={styles.flex}>
                  <CardTitle>TODAY</CardTitle>
                  <Text style={[styles.totalValue, { color: colors.text }]}>
                    {formatMinutes(total)}
                    <Text style={[styles.totalOf, { color: colors.muted }]}> of {formatMinutes(dailyScreenLimitMinutes)}</Text>
                  </Text>
                </View>
              </View>
              <GradientBar feature={total > dailyScreenLimitMinutes ? 'jog' : 'screen'} height={8} progress={total / dailyScreenLimitMinutes} />
              {verdict ? <Text style={[styles.verdict, { color: verdictColor }]}>{verdict.message}</Text> : null}
            </FeatureCard>
          ) : null}

          <SectionHeader title="Last 7 days" />
          <FeatureCard align="stretch" feature="slate">
            <View style={styles.chart}>
              {week.map((day) => {
                const over = (day.minutes ?? 0) > dailyScreenLimitMinutes;
                return (
                  <View key={day.key} accessibilityLabel={`${day.key}: ${day.minutes === null ? 'no data' : formatMinutes(day.minutes)}`} style={styles.barCol}>
                    <Text style={[styles.barValue, { color: colors.muted }]}>{day.minutes === null ? '' : Math.round(day.minutes / 6) / 10}</Text>
                    <View style={styles.barTrack}>
                      <LinearGradient
                        colors={over ? [colors.danger, colors.danger] : [featureColors.screen.main, featureColors.screen.deep]}
                        style={[styles.bar, { height: `${Math.max(2, ((day.minutes ?? 0) / weekMax) * 100)}%`, opacity: day.minutes === null ? 0.2 : 1 }]}
                      />
                    </View>
                    <Text style={[styles.barLabel, { color: colors.subtle }]}>{day.label}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.chartHint, { color: colors.subtle }]}>Hours per day · red is over your limit</Text>
          </FeatureCard>

          <SectionHeader title="Daily limit" />
          <FeatureCard align="stretch" feature="screen">
            <Stepper
              label="All apps together"
              max={720}
              min={30}
              onChange={(value) => updatePreferences({ dailyScreenLimitMinutes: value })}
              step={15}
              suffix="min"
              value={dailyScreenLimitMinutes}
            />
          </FeatureCard>

          <SectionHeader title="App limits" />
          <FeatureCard align="stretch" feature="focus" style={styles.list}>
            {limited.length === 0 ? <Text style={{ color: colors.muted }}>No app limits. Tap an app below to add one.</Text> : null}
            {limited.map((app) => (
              <AppLimitRow key={app.key} app={app} onPress={() => setEditing(app)} />
            ))}
          </FeatureCard>

          {others.length > 0 ? (
            <>
              <SectionHeader title="Other apps today" />
              <FeatureCard align="stretch" feature="slate" style={styles.list}>
                {others.map((app) => (
                  <AppLimitRow key={app.key} app={app} onPress={() => setEditing(app)} />
                ))}
              </FeatureCard>
            </>
          ) : supported && permitted ? null : (
            <EmptyCard feature="screen" icon="phone-android" text="Once usage access is on, your most-used apps show up here." title="No usage yet" />
          )}
        </>
      )}

      <LimitSheet app={editing} onClose={() => setEditing(null)} onSave={saveLimit} />
    </Screen>
  );
}

function AppLimitRow({ app, onPress }: { app: AppRow; onPress: () => void }) {
  const { colors } = usePreferences();
  const over = app.limit !== undefined && app.minutes > app.limit;
  const tint = watchedApp(app.key)?.color ?? colors.primary;

  return (
    <Pressable accessibilityHint="Set a daily limit" onPress={onPress} style={styles.appRow}>
      <View style={[styles.appIcon, { backgroundColor: `${tint}22` }]}>
        <Text style={[styles.appInitial, { color: tint }]}>{app.label.slice(0, 1).toUpperCase()}</Text>
      </View>
      <View style={styles.flex}>
        <View style={styles.appHead}>
          <Text numberOfLines={1} style={[styles.appName, { color: colors.text }]}>
            {app.label}
          </Text>
          <Text style={[styles.appMinutes, { color: over ? colors.danger : colors.muted }]}>
            {formatMinutes(app.minutes)}
            {app.limit ? ` / ${formatMinutes(app.limit)}` : ''}
          </Text>
        </View>
        {app.limit ? <ProgressBar color={over ? colors.danger : tint} progress={app.minutes / app.limit} /> : null}
      </View>
    </Pressable>
  );
}

function LimitSheet({ app, onClose, onSave }: { app: AppRow | null; onClose: () => void; onSave: (key: string, limit: number) => void }) {
  const [value, setValue] = useState(30);
  const [shownKey, setShownKey] = useState<string | null>(null);

  // Reset the stepper whenever a different app is opened.
  if (app && app.key !== shownKey) {
    setShownKey(app.key);
    setValue(app.limit ?? 30);
  }

  return (
    <Sheet onClose={onClose} subtitle="You'll get one notification when you pass it." title={app ? `${app.label} limit` : ''} visible={!!app}>
      <Stepper label="Minutes per day" max={600} min={5} onChange={setValue} step={5} suffix="min" value={value} />
      <View style={styles.sheetActions}>
        <Button label="Save limit" onPress={() => app && onSave(app.key, value)} />
        {app?.limit ? <Button label="Remove limit" onPress={() => onSave(app.key, 0)} variant="ghost" /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  totalHead: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  totalValue: {
    fontSize: 30,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  totalOf: {
    fontSize: 15,
    fontWeight: '600',
  },
  verdict: {
    fontSize: 13,
    fontWeight: '600',
  },
  chart: {
    flexDirection: 'row',
    gap: spacing.sm,
    height: 140,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  barValue: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    height: 14,
  },
  barTrack: {
    flex: 1,
    justifyContent: 'flex-end',
    width: '70%',
  },
  bar: {
    borderRadius: 6,
    width: '100%',
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  chartHint: {
    fontSize: 12,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  list: {
    gap: spacing.lg,
  },
  appRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  appIcon: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  appInitial: {
    fontSize: 17,
    fontWeight: '800',
  },
  appHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  appName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  appMinutes: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  sheetActions: {
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
});
