import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { FieldLabel, TextField } from '@/components/ui/primitives';
import { radius, spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';
import { normalizeTime } from '@/lib/date';

function toDate(value: string, fallback: string) {
  const [hours, minutes] = (normalizeTime(value) ?? fallback).split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}

const fromDate = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/**
 * Time input: the native clock picker on phones, a text box on web.
 * `value` is "HH:MM" or "" (no time).
 */
export function TimeField({
  clearable,
  fallback = '07:00',
  label,
  onChange,
  placeholder = 'Add time',
  value,
}: {
  clearable?: boolean;
  fallback?: string;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  const { colors } = usePreferences();
  const [iosOpen, setIosOpen] = useState(false);
  const [webText, setWebText] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);

  if (syncedValue !== value) {
    setSyncedValue(value);
    setWebText(value);
  }

  if (Platform.OS === 'web') {
    return (
      <TextField
        label={label}
        maxLength={5}
        onBlur={() => onChange(webText.trim() ? (normalizeTime(webText) ?? value) : '')}
        onChangeText={setWebText}
        placeholder="HH:MM"
        value={webText}
      />
    );
  }

  function open() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        is24Hour: true,
        mode: 'time',
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(fromDate(date));
        },
        value: toDate(value, fallback),
      });
    } else {
      setIosOpen((current) => !current);
    }
  }

  return (
    <View style={styles.field}>
      <FieldLabel text={label} />
      <View style={styles.row}>
        <Pressable
          accessibilityLabel={`${label}: ${value || 'not set'}`}
          accessibilityRole="button"
          onPress={open}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.background, borderColor: colors.border },
            pressed && styles.pressed,
          ]}>
          <MaterialIcons color={colors.muted} name="schedule" size={20} />
          <Text style={[styles.value, { color: value ? colors.text : colors.subtle }]}>{value || placeholder}</Text>
        </Pressable>
        {clearable && value ? (
          <Pressable accessibilityLabel={`Clear ${label}`} hitSlop={10} onPress={() => onChange('')} style={styles.clear}>
            <MaterialIcons color={colors.muted} name="close" size={20} />
          </Pressable>
        ) : null}
      </View>
      {Platform.OS === 'ios' && iosOpen ? (
        <DateTimePicker
          display="spinner"
          mode="time"
          onChange={(_, date) => date && onChange(fromDate(date))}
          value={toDate(value, fallback)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: spacing.lg,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: spacing.md,
  },
  value: {
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  clear: {
    padding: spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
});
