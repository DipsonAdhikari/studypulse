import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';

import { radius, spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';

export type IconName = keyof typeof MaterialIcons.glyphMap;

/* ---------- Surfaces ---------- */

export function Card({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, resolvedColorScheme } = usePreferences();
  const cardStyle = [
    styles.card,
    { backgroundColor: colors.card },
    resolvedColorScheme === 'dark' ? { borderColor: colors.border } : styles.cardLight,
  ];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }

  return <View style={[cardStyle, style]}>{children}</View>;
}

export function SectionHeader({
  actionLabel,
  onAction,
  title,
}: {
  actionLabel?: string;
  onAction?: () => void;
  title: string;
}) {
  const { colors } = usePreferences();

  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onAction}>
          <Text style={[styles.sectionAction, { color: colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------- Buttons ---------- */

type ButtonVariant = 'danger' | 'ghost' | 'primary' | 'secondary';

/** A rounded surface filled with the theme's hero gradient (flat for solid palettes). */
export function HeroSurface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = usePreferences();
  return (
    <View style={[{ backgroundColor: colors.gradient[0], overflow: 'hidden' }, style]}>
      <LinearGradient colors={colors.gradient} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      {children}
    </View>
  );
}

export function Button({
  disabled,
  icon,
  label,
  loading,
  onPress,
  style,
  variant = 'primary',
}: {
  disabled?: boolean;
  icon?: IconName;
  label: string;
  loading?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  variant?: ButtonVariant;
}) {
  const { colors } = usePreferences();
  const palette = {
    danger: { background: colors.dangerSoft, foreground: colors.danger },
    ghost: { background: 'transparent', foreground: colors.primary },
    primary: { background: colors.primary, foreground: colors.isGradient ? '#FFFFFF' : colors.onPrimary },
    secondary: { background: colors.primarySoft, foreground: colors.primaryOnSoft },
  }[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.background },
        isDisabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}>
      {variant === 'primary' && colors.isGradient ? (
        <LinearGradient colors={colors.gradient} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      ) : null}
      {loading ? (
        <ActivityIndicator color={palette.foreground} />
      ) : (
        <>
          {icon ? <MaterialIcons color={palette.foreground} name={icon} size={20} /> : null}
          <Text style={[styles.buttonText, { color: palette.foreground }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  accessibilityLabel,
  disabled,
  icon,
  loading,
  onPress,
  size = 42,
  tone = 'default',
}: {
  accessibilityLabel: string;
  disabled?: boolean;
  icon: IconName;
  loading?: boolean;
  onPress: () => void;
  size?: number;
  tone?: 'danger' | 'default' | 'primary';
}) {
  const { colors } = usePreferences();
  const palette = {
    danger: { background: colors.dangerSoft, foreground: colors.danger },
    default: { background: colors.elevated, foreground: colors.text },
    primary: { background: colors.primary, foreground: colors.onPrimary },
  }[tone];

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      disabled={disabled || loading}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: palette.background, borderRadius: size / 3, height: size, width: size },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.foreground} size="small" />
      ) : (
        <MaterialIcons color={palette.foreground} name={icon} size={Math.round(size * 0.52)} />
      )}
    </Pressable>
  );
}

/* ---------- Selection ---------- */

export function Chip({
  active,
  dotColor,
  icon,
  label,
  onPress,
}: {
  active: boolean;
  dotColor?: string;
  icon?: IconName;
  label: string;
  onPress: () => void;
}) {
  const { colors } = usePreferences();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.elevated,
          borderColor: active ? colors.primary : colors.border,
        },
        pressed && styles.pressed,
      ]}>
      {dotColor ? <View style={[styles.chipDot, { backgroundColor: dotColor }]} /> : null}
      {icon ? <MaterialIcons color={active ? colors.onPrimary : colors.muted} name={icon} size={16} /> : null}
      <Text numberOfLines={1} style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export type Option<T extends string> = { dotColor?: string; label: string; value: T };

export function ChipGroup<T extends string>({
  label,
  onSelect,
  options,
  scrollable,
  selected,
}: {
  label?: string;
  onSelect: (value: T) => void;
  options: Option<T>[];
  scrollable?: boolean;
  selected: T | T[] | null;
}) {
  const isActive = (value: T) => (Array.isArray(selected) ? selected.includes(value) : selected === value);
  const chips = options.map((option) => (
    <Chip
      key={option.value}
      active={isActive(option.value)}
      dotColor={option.dotColor}
      label={option.label}
      onPress={() => onSelect(option.value)}
    />
  ));

  return (
    <View style={styles.field}>
      {label ? <FieldLabel text={label} /> : null}
      {scrollable ? (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRowNoWrap}>{chips}</View>
        </ScrollView>
      ) : (
        <View style={styles.chipRow}>{chips}</View>
      )}
    </View>
  );
}

export function SegmentedControl<T extends string>({
  onChange,
  options,
  value,
}: {
  onChange: (value: T) => void;
  options: (Option<T> & { icon?: IconName })[];
  value: T;
}) {
  const { colors } = usePreferences();

  return (
    <View style={[styles.segmented, { backgroundColor: colors.elevated }]}>
      {options.map((option) => {
        const active = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && [styles.segmentActive, { backgroundColor: colors.card }]]}>
            {option.icon ? (
              <MaterialIcons color={active ? colors.primary : colors.muted} name={option.icon} size={17} />
            ) : null}
            <Text numberOfLines={1} style={[styles.segmentText, { color: active ? colors.text : colors.muted }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({
  label,
  max = 999,
  min = 1,
  onChange,
  step = 1,
  suffix,
  value,
}: {
  label: string;
  max?: number;
  min?: number;
  onChange: (value: number) => void;
  step?: number;
  suffix?: string;
  value: number;
}) {
  const { colors } = usePreferences();

  return (
    <View style={styles.stepperRow}>
      <Text style={[styles.stepperLabel, { color: colors.text }]}>{label}</Text>
      <View style={[styles.stepper, { backgroundColor: colors.elevated }]}>
        <IconButton
          accessibilityLabel={`Decrease ${label}`}
          disabled={value <= min}
          icon="remove"
          onPress={() => onChange(Math.max(min, value - step))}
          size={34}
        />
        <Text style={[styles.stepperValue, { color: colors.text }]}>
          {value}
          {suffix ? <Text style={[styles.stepperSuffix, { color: colors.muted }]}> {suffix}</Text> : null}
        </Text>
        <IconButton
          accessibilityLabel={`Increase ${label}`}
          disabled={value >= max}
          icon="add"
          onPress={() => onChange(Math.min(max, value + step))}
          size={34}
        />
      </View>
    </View>
  );
}

/* ---------- Inputs ---------- */

export function FieldLabel({ text }: { text: string }) {
  const { colors } = usePreferences();

  return <Text style={[styles.fieldLabel, { color: colors.muted }]}>{text}</Text>;
}

export function TextField({
  error,
  hint,
  icon,
  label,
  style,
  ...inputProps
}: TextInputProps & { error?: string; hint?: string; icon?: IconName; label?: string }) {
  const { colors } = usePreferences();

  return (
    <View style={styles.field}>
      {label ? <FieldLabel text={label} /> : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.background,
            borderColor: error ? colors.danger : colors.border,
          },
          inputProps.multiline && styles.inputWrapMultiline,
        ]}>
        {icon ? <MaterialIcons color={colors.muted} name={icon} size={20} /> : null}
        <TextInput
          placeholderTextColor={colors.subtle}
          {...inputProps}
          style={[styles.input, { color: colors.text }, inputProps.multiline && styles.inputMultiline, style]}
        />
      </View>
      {error ? (
        <Text style={[styles.fieldHint, { color: colors.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.fieldHint, { color: colors.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

/* ---------- Feedback ---------- */

export function Banner({
  actionLabel,
  message,
  onAction,
  tone = 'error',
}: {
  actionLabel?: string;
  message: string;
  onAction?: () => void;
  tone?: 'error' | 'info' | 'success' | 'warning';
}) {
  const { colors } = usePreferences();
  const palette = {
    error: { background: colors.dangerSoft, foreground: colors.danger, icon: 'error-outline' as IconName },
    info: { background: colors.primarySoft, foreground: colors.primaryOnSoft, icon: 'info-outline' as IconName },
    success: { background: colors.successSoft, foreground: colors.success, icon: 'check-circle-outline' as IconName },
    warning: { background: colors.warningSoft, foreground: colors.warning, icon: 'warning-amber' as IconName },
  }[tone];

  return (
    <View accessibilityRole="alert" style={[styles.banner, { backgroundColor: palette.background }]}>
      <MaterialIcons color={palette.foreground} name={palette.icon} size={20} />
      <Text style={[styles.bannerText, { color: palette.foreground }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onAction}>
          <Text style={[styles.bannerAction, { color: palette.foreground }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  actionLabel,
  icon,
  onAction,
  text,
  title,
}: {
  actionLabel?: string;
  icon: IconName;
  onAction?: () => void;
  text: string;
  title: string;
}) {
  const { colors } = usePreferences();

  return (
    <Card style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
        <MaterialIcons color={colors.primary} name={icon} size={26} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyText, { color: colors.muted }]}>{text}</Text>
      {actionLabel && onAction ? (
        <Button icon="add" label={actionLabel} onPress={onAction} style={styles.emptyButton} variant="secondary" />
      ) : null}
    </Card>
  );
}

export function LoadingState({ text = 'Loading…' }: { text?: string }) {
  const { colors } = usePreferences();

  return (
    <Card style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
      <Text style={[styles.loadingText, { color: colors.muted }]}>{text}</Text>
    </Card>
  );
}

/* ---------- Data display ---------- */

export function StatTile({
  icon,
  label,
  tint,
  value,
}: {
  icon: IconName;
  label: string;
  tint?: string;
  value: string | number;
}) {
  const { colors } = usePreferences();
  const color = tint ?? colors.primary;

  return (
    <Card style={styles.statTile}>
      <View style={[styles.statIcon, { backgroundColor: `${color}1F` }]}>
        <MaterialIcons color={color} name={icon} size={18} />
      </View>
      <Text numberOfLines={1} style={[styles.statValue, { color: colors.text }]}>
        {value}
      </Text>
      <Text numberOfLines={1} style={[styles.statLabel, { color: colors.muted }]}>
        {label}
      </Text>
    </Card>
  );
}

export function Badge({ color, icon, label }: { color: string; icon?: IconName; label: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: `${color}1F` }]}>
      {icon ? <MaterialIcons color={color} name={icon} size={13} /> : null}
      <Text numberOfLines={1} style={[styles.badgeText, { color }]}>
        {label}
      </Text>
    </View>
  );
}

export function ProgressBar({ color, progress }: { color?: string; progress: number }) {
  const { colors } = usePreferences();
  const clamped = Math.min(Math.max(progress, 0), 1);

  return (
    <View style={[styles.progressTrack, { backgroundColor: colors.elevated }]}>
      <View
        style={[
          styles.progressFill,
          { backgroundColor: color ?? colors.primary, width: `${clamped * 100}%` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
  },
  cardLight: {
    borderColor: 'transparent',
    elevation: 2,
    shadowColor: '#1E293B',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.45,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    marginTop: spacing.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  sectionAction: {
    fontSize: 14,
    fontWeight: '600',
  },
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  button: {
    alignItems: 'center',
    borderRadius: radius.md,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: spacing.lg,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 6,
    maxWidth: 240,
    minHeight: 36,
    paddingHorizontal: 14,
  },
  chipDot: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chipRowNoWrap: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.sm,
  },
  segmented: {
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
  },
  segment: {
    alignItems: 'center',
    borderRadius: radius.sm,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 6,
  },
  segmentActive: {
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { height: 1, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  stepperRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  stepperLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    paddingRight: spacing.md,
  },
  stepper: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: 4,
  },
  stepperValue: {
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    minWidth: 56,
    textAlign: 'center',
  },
  stepperSuffix: {
    fontSize: 12,
    fontWeight: '500',
  },
  field: {
    marginBottom: spacing.lg,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
  },
  fieldHint: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
  },
  inputWrap: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  inputWrapMultiline: {
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    minHeight: 48,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  banner: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  bannerAction: {
    fontSize: 13,
    fontWeight: '800',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyIcon: {
    alignItems: 'center',
    borderRadius: radius.lg,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: spacing.md,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: spacing.lg,
    minHeight: 42,
  },
  loading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  statTile: {
    flex: 1,
    padding: 14,
  },
  statIcon: {
    alignItems: 'center',
    borderRadius: radius.sm,
    height: 32,
    justifyContent: 'center',
    marginBottom: 10,
    width: 32,
  },
  statValue: {
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  badge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 4,
    maxWidth: 200,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressTrack: {
    borderRadius: radius.pill,
    height: 8,
    overflow: 'hidden',
  },
  progressFill: {
    borderRadius: radius.pill,
    height: '100%',
  },
});
