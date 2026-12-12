import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HabitFormSheet } from '@/components/habit-form';
import { RunLogSheet } from '@/components/log-sheets';
import { Badge, EmptyCard, FeatureCard, GradientButton, StatRow, TintStat } from '@/components/ui/feature';
import { Banner, Button, IconButton, SectionHeader } from '@/components/ui/primitives';
import { BackButton } from '@/components/ui/back-button';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useFocusRefresh } from '@/hooks/use-focus-refresh';
import { confirmAction } from '@/lib/confirm';
import { formatMinutes, parseDateKey, toDateKey } from '@/lib/date';
import { deleteRun, fetchRuns, formatPace, RunLog } from '@/lib/habits-api';
import {
  CheckInStatus,
  daysClean,
  earnedBadges,
  habitColor,
  habitIcon,
  isDueOn,
  nextBadge,
  perfectWeeks,
  repeatLabel,
  startDate,
  streakBadges,
  streakInfo,
} from '@/lib/habits';

const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const fmt = (key: string) => shortDate.format(parseDateKey(key) ?? new Date());

export default function HabitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { colors } = usePreferences();
  const { checkIn, habits, index, refresh } = useHabits();
  const habit = habits.find((item) => item.id === id) ?? null;

  const [monthOffset, setMonthOffset] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [runs, setRuns] = useState<RunLog[]>([]);
  const [runOpen, setRunOpen] = useState(false);
  const [error, setError] = useState('');

  const isRun = habit?.log_kind === 'run';
  const loadRuns = useCallback(async () => {
    if (!session || !isRun || !id) return;
    const all = await fetchRuns(session.user.id).catch(() => []);
    setRuns(all.filter((run) => run.routine_id === id));
  }, [id, isRun, session]);

  useFocusRefresh(useCallback(() => loadRuns(), [loadRuns]));

  const info = useMemo(() => (habit ? streakInfo(habit, index) : null), [habit, index]);

  if (!habit || !info) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader left={<BackButton fallback="/habits" />} title="Habit" />
        <EmptyCard feature="slate" icon="search-off" text="It may have been deleted." title="Habit not found" />
      </Screen>
    );
  }

  const color = habitColor(habit);
  const isQuit = habit.kind === 'quit';
  const today = toDateKey(new Date());
  const clean = isQuit ? daysClean(habit, index) : 0;
  const earned = earnedBadges(info.best);
  const upcoming = nextBadge(isQuit ? clean : info.current);
  const progressBase = isQuit ? clean : info.current;
  const previousBadgeDays = [...streakBadges].reverse().find((badge) => badge.days <= progressBase)?.days ?? 0;
  const rate = info.totalDue ? info.totalDone / info.totalDue : 0;
  const weeks = perfectWeeks(habit, index);
  const slips = info.runs.filter((run) => run.endedBy === 'slipped').length;

  // Calendar for the visible month.
  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + monthOffset);
  const firstWeekday = (base.getDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, day) => toDateKey(new Date(base.getFullYear(), base.getMonth(), day + 1))),
  ];

  async function setDayStatus(status: CheckInStatus | null) {
    if (!habit || !dayKey) return;
    setError('');
    try {
      await checkIn(habit, dayKey, status);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save.');
    }
    setDayKey(null);
  }

  async function removeRun(run: RunLog) {
    if (!session) return;
    if (!(await confirmAction({ message: `${run.distance_km} km on ${fmt(run.log_date)}`, title: 'Delete this run?' }))) return;
    await deleteRun(session.user.id, run.id).catch(() => undefined);
    loadRuns();
  }

  const monthRuns = runs.filter((run) => run.log_date.slice(0, 7) === today.slice(0, 7));
  const totalKm = (list: RunLog[]) => list.reduce((sum, run) => sum + run.distance_km, 0);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} onRefresh={() => Promise.all([refresh({ silent: true }), loadRuns()])}>
      <ScreenHeader
        left={<BackButton fallback="/habits" />}
        right={<IconButton accessibilityLabel="Edit habit" icon="edit" onPress={() => setEditOpen(true)} />}
        subtitle={`${isQuit ? 'Quitting' : repeatLabel(habit)}${habit.start_time ? ` · ${habit.start_time.slice(0, 5)}` : ''}${habit.is_active ? '' : ' · paused'}`}
        title={habit.title}
      />
      {error ? <Banner message={error} /> : null}

      {/* Hero */}
      <View style={styles.hero}>
        <LinearGradient colors={[color, `${color}AA`]} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
        <View style={[styles.orb, styles.orbA]} />
        <View style={[styles.orb, styles.orbB]} />
        <View style={styles.heroIcon}>
          <MaterialIcons color="#fff" name={habitIcon(habit)} size={30} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.heroValue}>
            {isQuit ? clean : info.current}
            <Text style={styles.heroUnit}> {isQuit ? (clean === 1 ? 'day clean' : 'days clean') : 'day streak'}</Text>
          </Text>
          {upcoming ? (
            <>
              <View style={styles.heroTrack}>
                <View
                  style={[
                    styles.heroFill,
                    { width: `${Math.min(1, Math.max(0, (progressBase - previousBadgeDays) / Math.max(1, upcoming.days - previousBadgeDays))) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.heroHint}>
                {upcoming.days - progressBase} more day{upcoming.days - progressBase === 1 ? '' : 's'} to “{upcoming.title}”
              </Text>
            </>
          ) : (
            <Text style={styles.heroHint}>Every badge earned. Legendary. 🏆</Text>
          )}
        </View>
      </View>

      <View style={styles.stats}>
        <StatRow>
          <TintStat feature="gold" icon="emoji-events" label="Best streak" value={`${info.best}d`} />
          <TintStat feature="habits" icon="check-circle" label={isQuit ? 'Clean days' : 'Times done'} value={String(info.totalDone)} />
          {isQuit ? (
            <TintStat feature="jog" icon="restart-alt" label="Slips" value={String(slips)} />
          ) : (
            <TintStat feature="focus" icon="insights" label="Success rate" value={`${Math.round(rate * 100)}%`} />
          )}
        </StatRow>
      </View>

      {habit.description ? (
        <FeatureCard align="stretch" feature="slate" style={styles.note}>
          <Text style={[styles.noteLabel, { color: colors.muted }]}>{isQuit ? 'WHY I’M QUITTING' : 'NOTE'}</Text>
          <Text style={[styles.noteText, { color: colors.text }]}>{habit.description}</Text>
        </FeatureCard>
      ) : null}

      {!isQuit ? (
        <GradientButton
          feature="focus"
          icon="timer"
          label="Start a focus session"
          onPress={() => router.navigate({ params: { habitId: habit.id }, pathname: '/timer' })}
          style={styles.focusButton}
        />
      ) : null}

      {/* Calendar */}
      <SectionHeader title="History" />
      <FeatureCard align="stretch" feature="slate">
        <View style={styles.monthBar}>
          <IconButton accessibilityLabel="Previous month" icon="chevron-left" onPress={() => setMonthOffset((m) => m - 1)} size={34} />
          <Text style={[styles.monthTitle, { color: colors.text }]}>{monthFormat.format(base)}</Text>
          <IconButton accessibilityLabel="Next month" disabled={monthOffset >= 0} icon="chevron-right" onPress={() => setMonthOffset((m) => m + 1)} size={34} />
        </View>
        <View style={styles.weekHeader}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => (
            <Text key={i} style={[styles.weekLabel, { color: colors.subtle }]}>
              {label}
            </Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((key, i) => {
            if (!key) return <View key={`blank-${i}`} style={styles.cell} />;
            const status = index.get(habit.id)?.get(key)?.status;
            const due = isDueOn(habit, key, index);
            const future = key > today;
            const beforeStart = key < startDate(habit);
            const success = status === 'done' || status === 'late';
            const bad = status === 'skipped' || status === 'slipped' || (due && !status && key < today);
            const tappable = !future && !beforeStart;
            return (
              <Pressable
                key={key}
                accessibilityLabel={`${key}: ${status ?? (due ? 'not ticked' : 'not scheduled')}`}
                disabled={!tappable}
                onPress={() => setDayKey(key)}
                style={styles.cell}>
                <View
                  style={[
                    styles.cellDot,
                    success && { backgroundColor: status === 'late' ? colors.warning : color },
                    !success && bad && { backgroundColor: `${colors.danger}22` },
                    key === today && { borderColor: colors.text, borderWidth: 1.5 },
                  ]}>
                  <Text
                    style={[
                      styles.cellText,
                      { color: success ? '#fff' : bad ? colors.danger : future || beforeStart || !due ? colors.subtle : colors.text },
                    ]}>
                    {Number(key.slice(8))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.calendarHint, { color: colors.subtle }]}>Tap a day to fix a check-in you forgot.</Text>
      </FeatureCard>

      {/* Badges */}
      <SectionHeader title={`Badges · ${earned.length}/${streakBadges.length}`} />
      <FeatureCard align="stretch" feature="gold" style={styles.badges}>
        {streakBadges.map((badge) => {
          const got = info.best >= badge.days || (isQuit && clean >= badge.days);
          return (
            <View key={badge.days} style={styles.badge}>
              {got ? (
                <Badge feature="gold" icon={badge.icon} size={46} />
              ) : (
                <View style={[styles.badgeIcon, { backgroundColor: colors.card }]}>
                  <MaterialIcons color={colors.subtle} name="lock-outline" size={22} />
                </View>
              )}
              <Text numberOfLines={1} style={[styles.badgeTitle, { color: got ? colors.text : colors.subtle }]}>
                {badge.title}
              </Text>
              <Text style={[styles.badgeDays, { color: colors.subtle }]}>{badge.days}d</Text>
            </View>
          );
        })}
        {!isQuit && weeks > 0 ? (
          <Text style={[styles.perfect, { color: colors.muted }]}>
            ⭐ {weeks} perfect week{weeks === 1 ? '' : 's'}
          </Text>
        ) : null}
      </FeatureCard>

      {/* Quit attempts */}
      {isQuit && info.runs.length > 0 ? (
        <>
          <SectionHeader title="Attempts" />
          <FeatureCard align="stretch" feature="focus" style={styles.list}>
            {[...info.runs].reverse().map((run) => (
              <View key={`${run.start}-${run.end}`} style={styles.attempt}>
                <MaterialIcons
                  color={run.endedBy === 'ongoing' ? colors.success : run.endedBy === 'slipped' ? colors.danger : colors.subtle}
                  name={run.endedBy === 'ongoing' ? 'trending-up' : run.endedBy === 'slipped' ? 'restart-alt' : 'remove'}
                  size={20}
                />
                <View style={styles.flex}>
                  <Text style={[styles.attemptTitle, { color: colors.text }]}>
                    {run.length} clean day{run.length === 1 ? '' : 's'}
                  </Text>
                  <Text style={[styles.attemptMeta, { color: colors.muted }]}>
                    {fmt(run.start)}
                    {run.start !== run.end ? ` – ${fmt(run.end)}` : ''} ·{' '}
                    {run.endedBy === 'ongoing' ? 'going strong' : run.endedBy === 'slipped' ? 'slipped' : 'not ticked'}
                  </Text>
                </View>
              </View>
            ))}
          </FeatureCard>
        </>
      ) : null}

      {/* Runs */}
      {isRun ? (
        <>
          <SectionHeader actionLabel="Log run" onAction={() => setRunOpen(true)} title="Runs" />
          <StatRow>
            <TintStat feature="jog" label="This month" value={`${totalKm(monthRuns).toFixed(1)} km`} />
            <TintStat feature="jog" label="All runs" value={String(runs.length)} />
            <TintStat feature="jog" label="Total" value={`${totalKm(runs).toFixed(0)} km`} />
          </StatRow>
          <FeatureCard align="stretch" feature="jog" style={styles.list}>
            {runs.length === 0 ? (
              <Text style={[styles.attemptMeta, { color: colors.muted }]}>No runs logged yet. Tick the habit to log one.</Text>
            ) : (
              runs.slice(0, 20).map((run) => (
                <Pressable key={run.id} onLongPress={() => removeRun(run)} style={styles.attempt}>
                  <MaterialIcons color={color} name="directions-run" size={20} />
                  <View style={styles.flex}>
                    <Text style={[styles.attemptTitle, { color: colors.text }]}>
                      {run.distance_km} km · {formatMinutes(Math.round(run.duration_min))}
                    </Text>
                    <Text style={[styles.attemptMeta, { color: colors.muted }]}>
                      {fmt(run.log_date)} · {formatPace(run.distance_km, run.duration_min)}
                      {run.note ? ` · ${run.note}` : ''}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
          </FeatureCard>
        </>
      ) : null}

      <DaySheet
        dayKey={dayKey}
        isQuit={isQuit}
        onClose={() => setDayKey(null)}
        onSelect={setDayStatus}
        status={dayKey ? (index.get(habit.id)?.get(dayKey)?.status ?? null) : null}
      />
      <HabitFormSheet habit={habit} onClose={() => setEditOpen(false)} onDeleted={() => router.back()} visible={editOpen} />
      <RunLogSheet dateKey={today} habitId={habit.id} onClose={() => setRunOpen(false)} onSaved={loadRuns} visible={runOpen} />
    </Screen>
  );
}

function DaySheet({
  dayKey,
  isQuit,
  onClose,
  onSelect,
  status,
}: {
  dayKey: string | null;
  isQuit: boolean;
  onClose: () => void;
  onSelect: (status: CheckInStatus | null) => void;
  status: CheckInStatus | null;
}) {
  const { colors } = usePreferences();
  const options: { label: string; status: CheckInStatus; tint: string }[] = isQuit
    ? [
        { label: 'Stayed clean', status: 'done', tint: colors.success },
        { label: 'Slipped', status: 'slipped', tint: colors.danger },
      ]
    : [
        { label: 'Done', status: 'done', tint: colors.success },
        { label: 'Done late', status: 'late', tint: colors.warning },
        { label: 'Skipped', status: 'skipped', tint: colors.danger },
      ];
  const title = dayKey ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', weekday: 'long' }).format(parseDateKey(dayKey) ?? new Date()) : '';

  return (
    <Sheet onClose={onClose} title={title} visible={!!dayKey}>
      <View style={styles.dayOptions}>
        {options.map((option) => (
          <Button
            key={option.status}
            icon={status === option.status ? 'check' : undefined}
            label={option.label}
            onPress={() => onSelect(option.status)}
            variant={status === option.status ? 'primary' : 'secondary'}
          />
        ))}
        {status ? <Button icon="undo" label="Clear" onPress={() => onSelect(null)} variant="ghost" /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  hero: {
    alignItems: 'center',
    borderRadius: radius.xl,
    flexDirection: 'row',
    gap: spacing.lg,
    overflow: 'hidden',
    padding: spacing.xl,
  },
  orb: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    position: 'absolute',
  },
  orbA: {
    height: 160,
    right: -50,
    top: -70,
    width: 160,
  },
  orbB: {
    bottom: -60,
    height: 110,
    left: -30,
    width: 110,
  },
  heroIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: radius.lg,
    height: 60,
    justifyContent: 'center',
    width: 60,
  },
  heroValue: {
    color: '#FFFFFF',
    fontSize: 34,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    marginBottom: spacing.sm,
  },
  heroUnit: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 15,
    fontWeight: '600',
  },
  heroTrack: {
    backgroundColor: 'rgba(255,255,255,0.28)',
    borderRadius: 4,
    height: 8,
    overflow: 'hidden',
  },
  heroFill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    height: '100%',
  },
  heroHint: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  note: {
    gap: 4,
    marginTop: spacing.md,
  },
  noteLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  noteText: {
    fontSize: 15,
    lineHeight: 21,
  },
  focusButton: {
    marginTop: spacing.md,
  },
  monthBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  weekHeader: {
    flexDirection: 'row',
  },
  weekLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    alignItems: 'center',
    paddingVertical: 4,
    width: `${100 / 7}%`,
  },
  cellDot: {
    alignItems: 'center',
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  cellText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  calendarHint: {
    fontSize: 12,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  badge: {
    alignItems: 'center',
    gap: 3,
    width: '33.33%',
  },
  badgeIcon: {
    alignItems: 'center',
    borderRadius: 16,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  badgeTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  badgeDays: {
    fontSize: 11,
  },
  perfect: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    width: '100%',
  },
  list: {
    gap: spacing.md,
  },
  attempt: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  attemptTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  attemptMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  dayOptions: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
});
