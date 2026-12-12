import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, Share, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { SleepLogSheet } from '@/components/log-sheets';
import { Badge, CardTitle, FeatureCard, GradientBar, GradientButton, tap } from '@/components/ui/feature';
import { ProgressRing } from '@/components/ui/progress-ring';
import { WaterVessel } from '@/components/water-icons';
import { featureColors, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useWater } from '@/contexts/water-context';
import { useFocusRefresh } from '@/hooks/use-focus-refresh';
import { ActiveJog, ActiveSleep, cancelJog, clearSleep, finishJog, getActiveJog, getActiveSleep, startJog, startSleep } from '@/lib/activity';
import { formatMinutes, formatRelativeDate, toDateKey } from '@/lib/date';
import { fetchRuns, fetchSleep, RunLog, saveRun, saveSleep, SleepLog, sleepMinutes } from '@/lib/habits-api';
import { Quote } from '@/lib/quotes';
import { AppUsageItem, canReadDeviceUsage, hasUsagePermission, openUsageSettings, readUsageWindow, watchedApp } from '@/lib/screen-time';
import { formatLitres } from '@/lib/water-api';
import { refreshWidgets } from '@/lib/widgets';

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const fmtClock = (iso: string) => clock.format(new Date(iso));

// ---------------------------------------------------------------------------
// Quote
// ---------------------------------------------------------------------------

/** Gradient quote card; tapping reveals the author and a share button. */
export function QuoteCard({ quote }: { quote: Quote }) {
  const { colors } = usePreferences();
  const [open, setOpen] = useState(false);

  return (
    <Pressable
      accessibilityHint={open ? 'Hides the author' : 'Shows the author and a share button'}
      accessibilityRole="button"
      onPress={() => setOpen((value) => !value)}
      style={({ pressed }) => [styles.quote, pressed && styles.pressed]}>
      <LinearGradient colors={colors.gradient} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      <View style={[styles.orb, styles.orbOne]} />
      <View style={[styles.orb, styles.orbTwo]} />
      <Text style={styles.quoteEyebrow}>TODAY’S THOUGHT</Text>
      <Text style={styles.quoteText}>{quote.text}</Text>
      {open ? (
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(140)} style={styles.quoteFooter}>
          <Text style={styles.quoteAuthor}>— {quote.author}</Text>
          <Pressable
            accessibilityLabel="Share quote"
            hitSlop={12}
            onPress={() => Share.share({ message: `“${quote.text}” — ${quote.author}` }).catch(() => undefined)}
            style={styles.shareButton}>
            <MaterialIcons color="#FFFFFF" name="ios-share" size={16} />
          </Pressable>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Hydration
// ---------------------------------------------------------------------------

/** `centered` (wide website only) lays it out like the Jog and Sleep tiles. */
export function HydrationCard({ centered, style }: { centered?: boolean; style?: StyleProp<ViewStyle> } = {}) {
  const { colors, resolvedColorScheme, waterContainer, waterGoalMl, waterServingMl } = usePreferences();
  const { addServing, logs, removeLast, setServings, totalMl } = useWater();
  const slots = Math.min(10, Math.max(1, Math.ceil(waterGoalMl / waterServingMl)));
  const count = logs.length;
  const extra = Math.max(0, count - slots);
  const percent = Math.round((totalMl / waterGoalMl) * 100);
  const emptyColor = resolvedColorScheme === 'dark' ? '#3B5B85' : '#93C5FD';

  return (
    <FeatureCard align={centered ? 'center' : 'stretch'} feature="water" style={style}>
      {centered ? (
        <>
          <Badge feature="water" icon="water-drop" />
          <CardTitle>HYDRATION</CardTitle>
          <Text style={[styles.tileValue, { color: colors.text }]}>
            {formatLitres(totalMl)}
            <Text style={[styles.headUnit, { color: colors.muted }]}> / {formatLitres(waterGoalMl)}</Text>
          </Text>
          <Text style={[styles.tileCaption, { color: colors.muted }]}>
            {totalMl >= waterGoalMl ? '💧 Goal reached today' : `${percent}% of today’s goal`}
          </Text>
        </>
      ) : (
      <>
      <View style={styles.headRow}>
        <Badge feature="water" icon="water-drop" size={36} />
        <View style={styles.flex}>
          <CardTitle>HYDRATION</CardTitle>
          <Text style={[styles.headValue, { color: colors.text }]}>
            {formatLitres(totalMl)}
            <Text style={[styles.headUnit, { color: colors.muted }]}> / {formatLitres(waterGoalMl)}</Text>
          </Text>
        </View>
        <Text style={[styles.percent, { color: featureColors.water.main }]}>{totalMl >= waterGoalMl ? '💧 Done' : `${percent}%`}</Text>
      </View>
      <GradientBar feature="water" height={8} progress={totalMl / waterGoalMl} />
      </>
      )}

      <View style={styles.vessels}>
        {Array.from({ length: slots }, (_, i) => {
          const filled = i < count;
          return (
            <Pressable
              key={i}
              accessibilityLabel={`Set to ${filled && i === count - 1 ? i : i + 1} ${waterContainer}s`}
              hitSlop={3}
              onPress={() => {
                tap();
                setServings(filled && i === count - 1 ? i : i + 1);
              }}
              style={styles.vessel}>
              <WaterVessel emptyColor={emptyColor} filled={filled} kind={waterContainer} size={28} />
            </Pressable>
          );
        })}
        {extra > 0 ? <Text style={[styles.extra, { color: featureColors.water.deep }]}>+{extra}</Text> : null}
      </View>

      <View style={[styles.row, centered && styles.wide]}>
        <Pressable
          accessibilityLabel="Remove last drink"
          disabled={count === 0}
          onPress={() => {
            tap();
            removeLast();
          }}
          style={[
            styles.roundButton,
            { backgroundColor: resolvedColorScheme === 'dark' ? 'rgba(96,165,250,0.18)' : '#FFFFFF', opacity: count === 0 ? 0.45 : 1 },
          ]}>
          <MaterialIcons color={resolvedColorScheme === 'dark' ? '#93C5FD' : featureColors.water.deep} name="remove" size={22} />
        </Pressable>
        <GradientButton
          compact
          feature="water"
          icon="add"
          label={`${waterContainer === 'bottle' ? 'Bottle' : 'Glass'} · ${formatLitres(waterServingMl)}`}
          onPress={() => {
            tap();
            addServing();
          }}
          style={styles.flex}
        />
      </View>

    </FeatureCard>
  );
}

// ---------------------------------------------------------------------------
// Screen time
// ---------------------------------------------------------------------------

export function ScreenTimeCard() {
  const { colors, dailyScreenLimitMinutes, resolvedColorScheme } = usePreferences();
  const [apps, setApps] = useState<AppUsageItem[] | null>(null);
  const [allowed, setAllowed] = useState(hasUsagePermission());
  const supported = canReadDeviceUsage();

  const load = useCallback(async () => {
    const ok = hasUsagePermission();
    setAllowed(ok);
    if (!supported || !ok) return;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    setApps(await readUsageWindow(start, new Date()).catch(() => []));
    refreshWidgets();
  }, [supported]);

  useFocusRefresh(load);

  if (!supported) return null;

  const total = (apps ?? []).reduce((sum, app) => sum + app.minutes, 0);
  const over = total > dailyScreenLimitMinutes;
  const left = dailyScreenLimitMinutes - total;

  return (
    <FeatureCard align="stretch" feature="screen" onPress={() => (allowed ? router.push('/screen-time') : openUsageSettings())}>
      {allowed ? (
        <>
          <View style={styles.headRow}>
            <View style={styles.flex}>
              <View style={styles.titleRow}>
                <Badge feature="screen" icon="hourglass-top" size={28} />
                <CardTitle>SCREEN TIME</CardTitle>
              </View>
              <Text style={[styles.screenValue, { color: over ? colors.danger : colors.text }]}>{formatMinutes(total)}</Text>
              <Text style={[styles.screenCaption, { color: over ? colors.danger : colors.muted }]}>
                {over ? `${formatMinutes(-left)} over your limit` : `${formatMinutes(left)} left of ${formatMinutes(dailyScreenLimitMinutes)}`}
              </Text>
            </View>
            <ProgressRing
              color={colors.danger}
              gradient={over ? undefined : [featureColors.screen.main, featureColors.screen.deep]}
              progress={total / dailyScreenLimitMinutes}
              size={76}
              strokeWidth={10}
              trackColor={resolvedColorScheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.85)'}>
              <Text style={[styles.ringPercent, { color: colors.text }]}>{Math.round((total / dailyScreenLimitMinutes) * 100)}%</Text>
            </ProgressRing>
          </View>
          {(apps ?? []).length > 0 ? (
            <View style={styles.chips}>
              {(apps ?? []).slice(0, 3).map((app) => (
                <View key={app.key} style={[styles.chip, { backgroundColor: resolvedColorScheme === 'dark' ? 'rgba(255,255,255,0.07)' : '#FFFFFF' }]}>
                  <View style={[styles.chipDot, { backgroundColor: watchedApp(app.key)?.color ?? featureColors.screen.main }]} />
                  <Text numberOfLines={1} style={[styles.chipText, { color: colors.text }]}>
                    {app.label}
                  </Text>
                  <Text style={[styles.chipTime, { color: colors.muted }]}>{formatMinutes(app.minutes)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.headRow}>
          <Badge feature="screen" icon="hourglass-top" size={36} />
          <View style={styles.flex}>
            <CardTitle>SCREEN TIME</CardTitle>
            <Text style={[styles.screenCaption, { color: colors.muted }]}>Tap to allow usage access and set app limits.</Text>
          </View>
          <MaterialIcons color={colors.subtle} name="chevron-right" size={24} />
        </View>
      )}
    </FeatureCard>
  );
}

// ---------------------------------------------------------------------------
// Jog (half-width tile)
// ---------------------------------------------------------------------------

export function JogCard({ style }: { style?: StyleProp<ViewStyle> } = {}) {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const { checkIn, habits, index } = useHabits();
  const [active, setActive] = useState<ActiveJog | null>(null);
  const [last, setLast] = useState<RunLog | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const userId = session?.user.id;
  const runHabit = habits.find((habit) => habit.log_kind === 'run' && habit.is_active) ?? null;

  const load = useCallback(async () => {
    setActive(await getActiveJog());
    if (userId) setLast((await fetchRuns(userId, 30).catch(() => []))[0] ?? null);
  }, [userId]);

  useFocusRefresh(load);

  async function start() {
    tap();
    setBusy(true);
    setMessage('');
    setActive(await startJog());
    setBusy(false);
  }

  async function finish() {
    if (!active || !userId) return;
    tap();
    setBusy(true);
    try {
      const jog = await finishJog(active);
      const today = toDateKey(new Date());
      const run = {
        distance_km: jog.distanceKm ?? 0,
        duration_min: jog.durationMin,
        ended_at: jog.endedAt,
        log_date: today,
        note: null,
        routine_id: runHabit?.id ?? null,
        started_at: jog.startedAt,
        steps: jog.steps,
      };
      await saveRun(userId, run);
      if (runHabit && !index.get(runHabit.id)?.get(today)) await checkIn(runHabit, today, 'done').catch(() => undefined);
      setActive(null);
      setLast({ ...run, id: 'new' });
      setMessage(`Nice! ${formatMinutes(Math.round(jog.durationMin))}${jog.steps !== null ? ` · ${jog.steps.toLocaleString()} steps` : ''}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the run.');
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    await cancelJog();
    setActive(null);
  }

  return (
    <FeatureCard feature="jog" onLongPress={active ? cancel : undefined} onPress={() => router.push('/runs')} style={[styles.tile, style]}>
      <Badge feature="jog" icon="directions-run" />
      <CardTitle>JOG</CardTitle>
      {active ? (
        <>
          <Text style={[styles.tileValue, { color: colors.text }]}>{fmtClock(active.startedAt)}</Text>
          <Text style={[styles.tileCaption, { color: colors.muted }]}>Running since · hold to cancel</Text>
        </>
      ) : (
        <>
          <Text numberOfLines={1} style={[styles.tileValue, { color: colors.text }]}>
            {last ? formatMinutes(Math.round(last.duration_min)) : '—'}
          </Text>
          <Text numberOfLines={2} style={[styles.tileCaption, { color: colors.muted }]}>
            {message ||
              (last
                ? `${formatRelativeDate(last.log_date)}${last.steps ? ` · ${last.steps.toLocaleString()} steps` : ''}`
                : 'Start & stop — time and steps noted')}
          </Text>
        </>
      )}
      <GradientButton
        disabled={busy}
        feature="jog"
        icon={active ? 'stop' : 'play-arrow'}
        label={active ? 'Finish' : 'Start'}
        onPress={active ? finish : start}
        style={styles.wide}
      />
    </FeatureCard>
  );
}

// ---------------------------------------------------------------------------
// Sleep (half-width tile)
// ---------------------------------------------------------------------------

export function SleepCard({ style }: { style?: StyleProp<ViewStyle> } = {}) {
  const { session } = useAuth();
  const { bedtime, colors, wakeTime } = usePreferences();
  const [active, setActive] = useState<ActiveSleep | null>(null);
  const [last, setLast] = useState<SleepLog | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const userId = session?.user.id;

  const load = useCallback(async () => {
    setActive(await getActiveSleep());
    if (userId) setLast((await fetchSleep(userId, 3).catch(() => []))[0] ?? null);
  }, [userId]);

  useFocusRefresh(load);

  async function goToBed() {
    tap();
    setActive(await startSleep());
  }

  async function wakeUp() {
    if (!active || !userId) return;
    tap();
    const wake = new Date();
    if (wake.getTime() - new Date(active.bedAt).getTime() < 60_000) {
      await clearSleep();
      setActive(null);
      return;
    }
    const log = { bed_at: active.bedAt, log_date: toDateKey(wake), quality: null, wake_at: wake.toISOString() };
    await saveSleep(userId, log).catch(() => undefined);
    await clearSleep();
    setActive(null);
    setLast({ ...log, id: 'new' });
  }

  async function rate(quality: number) {
    if (!last || !userId) return;
    tap();
    const next = { ...last, quality };
    setLast(next);
    await saveSleep(userId, { bed_at: next.bed_at, log_date: next.log_date, quality, wake_at: next.wake_at }).catch(() => undefined);
  }

  return (
    <FeatureCard feature="sleep" onLongPress={() => setEditOpen(true)} onPress={() => router.push('/sleep')} style={[styles.tile, style]}>
      <Badge feature="sleep" icon="bedtime" />
      <CardTitle>SLEEP</CardTitle>
      {active ? (
        <>
          <Text style={[styles.tileValue, { color: colors.text }]}>{fmtClock(active.bedAt)}</Text>
          <Text style={[styles.tileCaption, { color: colors.muted }]}>Asleep since · wake {wakeTime}</Text>
        </>
      ) : (
        <>
          <Text style={[styles.tileValue, { color: colors.text }]}>{last ? formatMinutes(sleepMinutes(last)) : '—'}</Text>
          {last ? (
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} accessibilityLabel={`Rate ${star} of 5`} hitSlop={3} onPress={() => rate(star)}>
                  <MaterialIcons color={star <= (last.quality ?? 0) ? '#F59E0B' : colors.subtle} name={star <= (last.quality ?? 0) ? 'star' : 'star-outline'} size={15} />
                </Pressable>
              ))}
            </View>
          ) : null}
          <Text numberOfLines={1} style={[styles.tileCaption, { color: colors.muted }]}>
            Bed {bedtime} · Wake {wakeTime}
          </Text>
        </>
      )}
      <GradientButton
        feature="sleep"
        icon={active ? 'wb-sunny' : 'nights-stay'}
        label={active ? 'I’m awake' : 'Bedtime'}
        onPress={active ? wakeUp : goToBed}
        style={styles.wide}
      />
      <SleepLogSheet existing={last} onClose={() => setEditOpen(false)} onSaved={load} visible={editOpen} />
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
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  headValue: {
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    marginTop: 1,
  },
  headUnit: {
    fontSize: 13,
    fontWeight: '700',
  },
  percent: {
    fontSize: 15,
    fontWeight: '800',
  },
  screenValue: {
    fontSize: 30,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 6,
  },
  screenCaption: {
    fontSize: 12,
    marginTop: 1,
  },
  ringPercent: {
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  wide: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.82,
  },
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  card: {
    alignItems: 'center',
    borderRadius: radius.xl,
    gap: spacing.sm,
    marginBottom: spacing.md,
    overflow: 'hidden',
    padding: spacing.xl,
  },
  tile: {
    flex: 1,
    padding: spacing.lg,
  },
  badge: {
    alignItems: 'center',
    borderRadius: 14,
    height: 40,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 40,
  },
  title: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  big: {
    fontSize: 34,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  bigUnit: {
    fontSize: 16,
    fontWeight: '700',
  },
  caption: {
    fontSize: 13,
    textAlign: 'center',
  },
  bar: {
    alignSelf: 'stretch',
    borderRadius: 6,
    height: 10,
    overflow: 'hidden',
  },
  barFill: {
    borderRadius: 6,
    height: '100%',
    overflow: 'hidden',
  },
  vessels: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'center',
  },
  vessel: {
    padding: 2,
  },
  extra: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 4,
  },
  row: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roundButton: {
    alignItems: 'center',
    borderRadius: 19,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  gradientButton: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: spacing.lg,
  },
  gradientButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  times: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  ringValue: {
    fontSize: 24,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  ringLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  chip: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipDot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  chipText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTime: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  tileValue: {
    fontSize: 24,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    textAlign: 'center',
  },
  tileCaption: {
    fontSize: 12,
    lineHeight: 16,
    minHeight: 32,
    textAlign: 'center',
  },
  stars: {
    flexDirection: 'row',
    gap: 1,
  },
  quote: {
    alignItems: 'center',
    borderRadius: radius.xl,
    marginBottom: spacing.md,
    overflow: 'hidden',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  orb: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    position: 'absolute',
  },
  orbOne: {
    height: 160,
    right: -50,
    top: -70,
    width: 160,
  },
  orbTwo: {
    bottom: -60,
    height: 120,
    left: -40,
    width: 120,
  },
  quoteEyebrow: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: spacing.sm,
  },
  quoteText: {
    color: '#FFFFFF',
    fontFamily: Platform.select({ android: 'serif', ios: 'Georgia', default: 'serif' }),
    fontSize: 19,
    fontStyle: 'italic',
    lineHeight: 28,
    textAlign: 'center',
  },
  quoteFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  quoteAuthor: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    fontWeight: '700',
  },
  shareButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
});
