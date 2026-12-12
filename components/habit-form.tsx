import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { TimeField } from '@/components/time-field';
import { Banner, Button, ChipGroup, FieldLabel, IconButton, SegmentedControl, Stepper, TextField } from '@/components/ui/primitives';
import { Sheet } from '@/components/ui/sheet';
import { radius, spacing } from '@/constants/app-theme';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { confirmAction } from '@/lib/confirm';
import { addDays, toDateKey, trimTime } from '@/lib/date';
import {
  buildSuggestions,
  Habit,
  HabitInput,
  HabitKind,
  habitColors,
  habitIcons,
  HabitSuggestion,
  quitSuggestions,
  RepeatType,
  weekOrder,
} from '@/lib/habits';
import { ensureNotificationPermission } from '@/lib/reminders';

type Form = {
  color: string;
  days: string[];
  description: string;
  icon: string;
  intervalDays: number;
  isActive: boolean;
  kind: HabitKind;
  logRun: boolean;
  quitDaysAgo: number;
  reminder: boolean;
  repeat: RepeatType;
  time: string;
  title: string;
};

function formFor(habit: Habit | null, kind: HabitKind): Form {
  if (!habit) {
    return {
      color: kind === 'quit' ? '#64748B' : habitColors[0],
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      description: '',
      icon: kind === 'quit' ? 'block' : 'check-circle',
      intervalDays: 2,
      isActive: true,
      kind,
      logRun: false,
      quitDaysAgo: 0,
      reminder: true,
      repeat: 'daily',
      time: '',
      title: '',
    };
  }

  return {
    color: habit.color ?? habitColors[0],
    days: habit.days_of_week?.length ? habit.days_of_week : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    description: habit.description ?? '',
    icon: habit.icon ?? 'check-circle',
    intervalDays: habit.interval_days ?? 2,
    isActive: habit.is_active,
    kind: habit.kind,
    logRun: habit.log_kind === 'run',
    quitDaysAgo: 0,
    reminder: habit.reminder,
    repeat: habit.repeat_type,
    time: trimTime(habit.start_time),
    title: habit.title,
  };
}

/** Create or edit a habit. Pass `habit` to edit; `initialKind` picks the tab for a new one. */
export function HabitFormSheet({
  habit,
  initialKind = 'build',
  onClose,
  onDeleted,
  visible,
}: {
  habit: Habit | null;
  initialKind?: HabitKind;
  onClose: () => void;
  onDeleted?: () => void;
  visible: boolean;
}) {
  const { colors } = usePreferences();
  const { deleteHabit, saveHabit } = useHabits();
  const [form, setForm] = useState<Form>(() => formFor(habit, initialKind));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showIcons, setShowIcons] = useState(false);
  const [openedFor, setOpenedFor] = useState<string | null>(null);

  // Reset the form each time the sheet opens for a different habit (or a new one).
  const key = visible ? `${habit?.id ?? 'new'}-${initialKind}` : null;
  if (key !== openedFor) {
    setOpenedFor(key);
    if (key) {
      setForm(formFor(habit, initialKind));
      setError('');
      setShowIcons(false);
    }
  }

  const set = <K extends keyof Form>(field: K, value: Form[K]) => setForm((current) => ({ ...current, [field]: value }));
  const isQuit = form.kind === 'quit';
  const suggestions = isQuit ? quitSuggestions : buildSuggestions;

  function applySuggestion(suggestion: HabitSuggestion) {
    setForm((current) => ({
      ...current,
      color: suggestion.color,
      icon: suggestion.icon,
      logRun: !!suggestion.logRun,
      time: suggestion.time ?? current.time,
      title: suggestion.title,
    }));
  }

  async function submit() {
    const title = form.title.trim();

    if (!title) return setError(isQuit ? 'What do you want to quit?' : 'Give your habit a name.');
    if (!isQuit && form.repeat === 'weekly' && form.days.length === 0) return setError('Pick at least one day.');

    const input: HabitInput = {
      anchor_date: habit?.anchor_date ?? toDateKey(addDays(new Date(), isQuit ? -form.quitDaysAgo : 0)),
      color: form.color,
      days_of_week: !isQuit && form.repeat === 'weekly' ? weekOrder.filter((day) => form.days.includes(day)) : [],
      description: form.description.trim() || null,
      end_time: null,
      icon: form.icon,
      interval_days: !isQuit && form.repeat === 'interval' ? form.intervalDays : null,
      is_active: form.isActive,
      kind: form.kind,
      log_kind: !isQuit && form.logRun ? 'run' : null,
      reminder: form.reminder && !!form.time,
      repeat_type: isQuit ? 'daily' : form.repeat,
      start_time: form.time || null,
      title,
    };

    setSaving(true);
    setError('');

    try {
      await saveHabit(input, habit?.id);
      if (input.reminder) await ensureNotificationPermission();
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!habit) return;

    const confirmed = await confirmAction({
      message: `"${habit.title}" and its whole history will be deleted. To keep the history, pause it instead.`,
      title: 'Delete this habit?',
    });
    if (!confirmed) return;

    setSaving(true);

    try {
      await deleteHabit(habit.id);
      onClose();
      onDeleted?.();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      footer={
        <View style={styles.footer}>
          {habit ? <IconButton accessibilityLabel="Delete habit" icon="delete-outline" onPress={remove} tone="danger" /> : null}
          <Button label={habit ? 'Save changes' : isQuit ? 'Start quitting' : 'Add habit'} loading={saving} onPress={submit} style={styles.flex} />
        </View>
      }
      onClose={onClose}
      title={habit ? 'Edit habit' : 'New habit'}
      visible={visible}>
      {error ? <Banner message={error} /> : null}

      {!habit ? (
        <View style={styles.block}>
          <SegmentedControl
            onChange={(kind) => setForm(formFor(null, kind))}
            options={[
              { icon: 'add-task', label: 'Build a habit', value: 'build' },
              { icon: 'block', label: 'Quit a habit', value: 'quit' },
            ]}
            value={form.kind}
          />
        </View>
      ) : null}

      {/* Name + icon */}
      <View style={styles.nameRow}>
        <Pressable
          accessibilityLabel="Choose icon and color"
          accessibilityRole="button"
          onPress={() => setShowIcons((current) => !current)}
          style={[styles.iconButton, { backgroundColor: `${form.color}22`, borderColor: showIcons ? form.color : 'transparent' }]}>
          <MaterialIcons color={form.color} name={form.icon as keyof typeof MaterialIcons.glyphMap} size={26} />
        </Pressable>
        <View style={styles.flex}>
          <TextField
            onChangeText={(title) => set('title', title)}
            placeholder={isQuit ? 'e.g. Smoking' : 'e.g. Drink water'}
            returnKeyType="done"
            value={form.title}
          />
        </View>
      </View>

      {showIcons ? (
        <View style={[styles.picker, { backgroundColor: colors.elevated }]}>
          <View style={styles.colors}>
            {habitColors.map((color) => (
              <Pressable
                key={color}
                accessibilityLabel={`Color ${color}`}
                onPress={() => set('color', color)}
                style={[styles.color, { backgroundColor: color, borderColor: form.color === color ? colors.text : 'transparent' }]}
              />
            ))}
          </View>
          <View style={styles.icons}>
            {habitIcons.map((icon) => (
              <Pressable
                key={icon}
                accessibilityLabel={icon}
                onPress={() => set('icon', icon)}
                style={[styles.iconCell, form.icon === icon && { backgroundColor: `${form.color}33` }]}>
                <MaterialIcons color={form.icon === icon ? form.color : colors.muted} name={icon} size={22} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {!habit && !form.title ? (
        <View style={styles.block}>
          <FieldLabel text="Popular" />
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
            <View style={styles.suggestions}>
              {suggestions.map((suggestion) => (
                <Pressable
                  key={suggestion.title}
                  accessibilityRole="button"
                  onPress={() => applySuggestion(suggestion)}
                  style={({ pressed }) => [styles.suggestion, { backgroundColor: colors.elevated }, pressed && styles.pressed]}>
                  <MaterialIcons color={suggestion.color} name={suggestion.icon} size={18} />
                  <Text style={[styles.suggestionText, { color: colors.text }]}>{suggestion.title}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      ) : null}

      {isQuit ? (
        !habit ? (
          <Stepper label="Already clean for" max={3650} min={0} onChange={(value) => set('quitDaysAgo', value)} suffix="days" value={form.quitDaysAgo} />
        ) : null
      ) : (
        <>
          <FieldLabel text="How often" />
          <SegmentedControl
            onChange={(repeat) => set('repeat', repeat)}
            options={[
              { label: 'Every day', value: 'daily' },
              { label: 'Some days', value: 'weekly' },
              { label: 'Every few days', value: 'interval' },
            ]}
            value={form.repeat}
          />
          <View style={styles.repeatBody}>
            {form.repeat === 'weekly' ? (
              <ChipGroup
                onSelect={(day) => set('days', form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day])}
                options={weekOrder.map((day) => ({ label: day, value: day }))}
                selected={form.days}
              />
            ) : form.repeat === 'interval' ? (
              <Stepper label="Every" max={90} min={2} onChange={(value) => set('intervalDays', value)} suffix="days" value={form.intervalDays} />
            ) : null}
          </View>
        </>
      )}

      <TimeField
        clearable
        fallback={isQuit ? '09:00' : '07:00'}
        label={isQuit ? 'Daily reminder time (optional)' : 'Time (optional)'}
        onChange={(time) => set('time', time)}
        placeholder={isQuit ? 'No reminder' : 'Any time of day'}
        value={form.time}
      />

      {form.time ? (
        <SwitchRow
          hint={isQuit ? 'A daily nudge to stay strong and tick the day.' : `Notification at ${form.time}.`}
          onChange={(value) => set('reminder', value)}
          title="Remind me"
          value={form.reminder}
        />
      ) : null}

      {!isQuit ? (
        <SwitchRow
          hint="Ask for distance and time when you tick it off."
          onChange={(value) => set('logRun', value)}
          title="Log runs"
          value={form.logRun}
        />
      ) : null}

      <TextField
        label={isQuit ? 'Why are you quitting? (optional)' : 'Note (optional)'}
        multiline
        onChangeText={(description) => set('description', description)}
        placeholder={isQuit ? 'Your reason, to read when it gets hard' : 'Why it matters or how to do it'}
        value={form.description}
      />

      {habit ? (
        <SwitchRow
          hint="Paused habits keep their history but leave your day."
          onChange={(value) => set('isActive', value)}
          title="Active"
          value={form.isActive}
        />
      ) : null}
    </Sheet>
  );
}

function SwitchRow({ hint, onChange, title, value }: { hint: string; onChange: (value: boolean) => void; title: string; value: boolean }) {
  const { colors } = usePreferences();

  return (
    <View style={styles.switchRow}>
      <View style={styles.flex}>
        <Text style={[styles.switchTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.switchHint, { color: colors.muted }]}>{hint}</Text>
      </View>
      <Switch
        onValueChange={onChange}
        thumbColor={value ? colors.primary : undefined}
        trackColor={{ false: colors.border, true: colors.primarySoft }}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  block: {
    marginBottom: spacing.lg,
  },
  nameRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
  },
  iconButton: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 2,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  picker: {
    borderRadius: radius.lg,
    gap: spacing.md,
    marginBottom: spacing.lg,
    padding: spacing.md,
  },
  colors: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  color: {
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    width: 28,
  },
  icons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  iconCell: {
    alignItems: 'center',
    borderRadius: radius.sm,
    height: 44,
    justifyContent: 'center',
    width: '16.66%',
  },
  suggestions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  suggestion: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
  },
  suggestionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  repeatBody: {
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  switchTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  switchHint: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
});
