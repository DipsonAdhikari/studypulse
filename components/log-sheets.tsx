import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TimeField } from '@/components/time-field';
import { Banner, Button, FieldLabel, TextField } from '@/components/ui/primitives';
import { Sheet } from '@/components/ui/sheet';
import { spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { addDays, formatMinutes, parseDateKey, toDateKey } from '@/lib/date';
import { formatPace, saveRun, saveSleep, SleepLog } from '@/lib/habits-api';

/** Asks for distance and time after ticking a running habit. Everything is optional. */
export function RunLogSheet({
  dateKey,
  habitId,
  onClose,
  onSaved,
  visible,
}: {
  dateKey: string;
  habitId: string | null;
  onClose: () => void;
  onSaved?: () => void;
  visible: boolean;
}) {
  const { colors } = usePreferences();
  const { session } = useAuth();
  const [distance, setDistance] = useState('');
  const [minutes, setMinutes] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDistance('');
      setMinutes('');
      setNote('');
      setError('');
    }
  }

  const km = Number(distance.replace(',', '.'));
  const min = Number(minutes.replace(',', '.'));
  const valid = km > 0 && km < 300 && min > 0 && min < 1440;

  async function save() {
    if (!session) return;
    if (!valid) return setError('Enter a distance in km and a time in minutes.');

    setSaving(true);
    try {
      await saveRun(session.user.id, {
        distance_km: Math.round(km * 100) / 100,
        duration_min: Math.round(min * 10) / 10,
        log_date: dateKey,
        note: note.trim() || null,
        routine_id: habitId,
      });
      onSaved?.();
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the run.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      footer={
        <View style={styles.footer}>
          <Button label="Skip" onPress={onClose} style={styles.flex} variant="secondary" />
          <Button icon="directions-run" label="Save run" loading={saving} onPress={save} style={styles.flex} />
        </View>
      }
      onClose={onClose}
      subtitle="Nice work! Log it to see your progress."
      title="Log your run"
      visible={visible}>
      {error ? <Banner message={error} /> : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField autoFocus keyboardType="decimal-pad" label="Distance (km)" onChangeText={setDistance} placeholder="5" value={distance} />
        </View>
        <View style={styles.flex}>
          <TextField keyboardType="decimal-pad" label="Time (minutes)" onChangeText={setMinutes} placeholder="30" value={minutes} />
        </View>
      </View>
      {valid ? (
        <Text style={[styles.pace, { color: colors.primary }]}>
          Pace {formatPace(km, min)} · {(km / (min / 60)).toFixed(1)} km/h
        </Text>
      ) : null}
      <TextField label="Note (optional)" onChangeText={setNote} placeholder="How did it feel?" value={note} />
    </Sheet>
  );
}

/** Log last night's sleep: bed time, wake time and how rested you feel. */
export function SleepLogSheet({
  existing,
  onClose,
  onSaved,
  visible,
}: {
  existing: SleepLog | null;
  onClose: () => void;
  onSaved?: () => void;
  visible: boolean;
}) {
  const { colors } = usePreferences();
  const { session } = useAuth();
  const [bed, setBed] = useState('23:00');
  const [wake, setWake] = useState('06:30');
  const [quality, setQuality] = useState(3);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const asTime = (iso: string) => {
        const date = new Date(iso);
        return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
      };
      setBed(existing ? asTime(existing.bed_at) : '23:00');
      setWake(existing ? asTime(existing.wake_at) : '06:30');
      setQuality(existing?.quality ?? 3);
      setError('');
    }
  }

  /** Bed time after wake time means "the evening before". */
  function nightTimes() {
    const today = (existing && parseDateKey(existing.log_date)) || new Date();
    const [wakeH, wakeM] = wake.split(':').map(Number);
    const [bedH, bedM] = bed.split(':').map(Number);
    const wakeAt = new Date(today);
    wakeAt.setHours(wakeH, wakeM, 0, 0);
    const bedAt = new Date(today);
    bedAt.setHours(bedH, bedM, 0, 0);
    if (bedAt >= wakeAt) bedAt.setTime(addDays(bedAt, -1).getTime());
    return { bedAt, wakeAt };
  }

  const { bedAt, wakeAt } = nightTimes();
  const total = Math.round((wakeAt.getTime() - bedAt.getTime()) / 60_000);

  async function save() {
    if (!session) return;

    setSaving(true);
    try {
      await saveSleep(session.user.id, {
        bed_at: bedAt.toISOString(),
        log_date: toDateKey(wakeAt),
        quality,
        wake_at: wakeAt.toISOString(),
      });
      onSaved?.();
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      footer={<Button icon="bedtime" label="Save sleep" loading={saving} onPress={save} />}
      onClose={onClose}
      subtitle={`${formatMinutes(total)} of sleep`}
      title="Last night"
      visible={visible}>
      {error ? <Banner message={error} /> : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <TimeField fallback="23:00" label="Went to bed" onChange={(value) => value && setBed(value)} value={bed} />
        </View>
        <View style={styles.flex}>
          <TimeField fallback="06:30" label="Woke up" onChange={(value) => value && setWake(value)} value={wake} />
        </View>
      </View>
      <FieldLabel text="How rested do you feel?" />
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable key={value} accessibilityLabel={`${value} of 5`} hitSlop={6} onPress={() => setQuality(value)}>
            <MaterialIcons color={value <= quality ? '#F59E0B' : colors.border} name={value <= quality ? 'star' : 'star-border'} size={36} />
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  pace: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: spacing.lg,
    marginTop: -spacing.sm,
  },
  stars: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
});
