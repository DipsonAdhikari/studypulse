import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Banner, Button, ChipGroup, IconName, Stepper, TextField } from '@/components/ui/primitives';
import { Sheet } from '@/components/ui/sheet';
import { featureColors, radius, spacing } from '@/constants/app-theme';
import { useCare } from '@/contexts/care-context';
import { usePreferences } from '@/contexts/preferences-context';
import { careIcons, CareRoutine, repeatChoices } from '@/lib/care';
import { confirmAction } from '@/lib/confirm';

const CUSTOM = 'custom';

/** Add or edit a self-care routine: title, icon and how often it repeats. */
export function CareFormSheet({ onClose, routine, visible }: { onClose: () => void; routine: CareRoutine | null; visible: boolean }) {
  const { colors } = usePreferences();
  const { add, edit, remove } = useCare();
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState<string>('event-repeat');
  const [days, setDays] = useState(7);
  const [custom, setCustom] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [shownFor, setShownFor] = useState<string | null>(null);

  // Reset the fields each time the sheet opens for a different routine (or a new one).
  const key = visible ? (routine?.id ?? 'new') : null;
  if (key !== shownFor) {
    setShownFor(key);
    if (key) {
      setTitle(routine?.title ?? '');
      setIcon(routine?.icon ?? 'event-repeat');
      setDays(routine?.interval_days ?? 7);
      setCustom(!!routine && !repeatChoices.some((choice) => choice.days === routine.interval_days));
      setError('');
    }
  }

  async function save() {
    const clean = title.trim();
    if (!clean) {
      setError('Give it a name.');
      return;
    }
    setSaving(true);
    try {
      const input = { icon, interval_days: days, title: clean };
      if (routine) await edit(routine.id, input);
      else await add([input]);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  async function del() {
    if (!routine || !(await confirmAction({ confirmLabel: 'Delete', message: routine.title, title: 'Delete this routine?' }))) return;
    await remove(routine.id);
    onClose();
  }

  return (
    <Sheet onClose={onClose} title={routine ? 'Edit routine' : 'New routine'} visible={visible}>
      {error ? <Banner message={error} /> : null}
      <TextField label="Name" maxLength={60} onChangeText={setTitle} placeholder="e.g. Trim nails" value={title} />

      <Text style={[styles.label, { color: colors.muted }]}>ICON</Text>
      <View style={styles.icons}>
        {careIcons.map((name) => {
          const active = name === icon;
          return (
            <Pressable
              key={name}
              accessibilityLabel={name.replace(/-/g, ' ')}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setIcon(name)}
              style={[
                styles.icon,
                { backgroundColor: active ? featureColors.care.main : colors.elevated, borderColor: active ? featureColors.care.deep : 'transparent' },
              ]}>
              <MaterialIcons color={active ? '#FFFFFF' : colors.muted} name={name as IconName} size={22} />
            </Pressable>
          );
        })}
      </View>

      <ChipGroup
        label="Repeat"
        onSelect={(value) => {
          if (value === CUSTOM) {
            setCustom(true);
            return;
          }
          setCustom(false);
          setDays(Number(value));
        }}
        options={[...repeatChoices.map((choice) => ({ label: choice.label, value: String(choice.days) })), { label: 'Custom', value: CUSTOM }]}
        scrollable
        selected={custom ? CUSTOM : String(days)}
      />
      {custom ? <Stepper label="Every" max={365} min={1} onChange={setDays} suffix={days === 1 ? 'day' : 'days'} value={days} /> : null}

      <View style={styles.actions}>
        <Button label={routine ? 'Save' : 'Add routine'} loading={saving} onPress={save} />
        {routine ? <Button icon="delete-outline" label="Delete" onPress={del} variant="ghost" /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  icons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.md,
  },
  icon: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 2,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  actions: {
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
});
