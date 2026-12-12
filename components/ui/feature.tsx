import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import type { IconName } from '@/components/ui/primitives';
import { FeatureName, featureColors, radius, spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';

/** Shared look for every screen: tinted gradient cards, gradient badges and buttons. */

export function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
}

export function FeatureCard({
  align = 'center',
  children,
  feature,
  onLongPress,
  onPress,
  style,
}: {
  align?: 'center' | 'stretch';
  children: ReactNode;
  feature: FeatureName;
  onLongPress?: () => void;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { resolvedColorScheme } = usePreferences();
  const tint = featureColors[feature].tint[resolvedColorScheme];

  // Website: a card with nothing to press is a plain box, so text boxes inside it take clicks.
  if (Platform.OS === 'web' && !onPress && !onLongPress) {
    return (
      <View style={[styles.card, { alignItems: align }, style]}>
        <LinearGradient colors={tint} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
        {children}
      </View>
    );
  }

  return (
    <Pressable
      disabled={!onPress && !onLongPress}
      onLongPress={onLongPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { alignItems: align }, pressed && styles.pressed, style]}>
      <LinearGradient colors={tint} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      {children}
    </Pressable>
  );
}

export function Badge({ feature, icon, size = 40 }: { feature: FeatureName; icon: IconName; size?: number }) {
  const { deep, main } = featureColors[feature];
  return (
    <View style={[styles.badge, { borderRadius: size * 0.34, height: size, width: size }]}>
      <LinearGradient colors={[main, deep]} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      <MaterialIcons color="#FFFFFF" name={icon} size={size * 0.5} />
    </View>
  );
}

export function CardTitle({ children }: { children: string }) {
  const { colors } = usePreferences();
  return <Text style={[styles.title, { color: colors.muted }]}>{children}</Text>;
}

export function GradientButton({
  compact,
  disabled,
  feature,
  icon,
  label,
  onPress,
  style,
}: {
  compact?: boolean;
  disabled?: boolean;
  feature: FeatureName;
  icon?: IconName;
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { deep, main } = featureColors[feature];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, compact && styles.buttonCompact, (pressed || disabled) && styles.pressed, style]}>
      <LinearGradient colors={[main, deep]} end={{ x: 1, y: 0 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      {icon ? <MaterialIcons color="#FFFFFF" name={icon} size={compact ? 16 : 18} /> : null}
      <Text numberOfLines={1} style={[styles.buttonText, compact && styles.buttonTextCompact]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function GradientBar({ feature, height = 10, progress }: { feature: FeatureName; height?: number; progress: number }) {
  const { resolvedColorScheme } = usePreferences();
  const { deep, main } = featureColors[feature];
  const width = `${Math.min(1, Math.max(0, progress)) * 100}%` as const;
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: resolvedColorScheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.8)', borderRadius: height / 2, height },
      ]}>
      <View style={[styles.barFill, { borderRadius: height / 2, width }]}>
        <LinearGradient colors={[main, deep]} end={{ x: 1, y: 0 }} start={{ x: 0, y: 0 }} style={styles.fill} />
      </View>
    </View>
  );
}

/** Small tinted stat tile: icon, big value, label. */
export function TintStat({ feature, icon, label, value }: { feature: FeatureName; icon?: IconName; label: string; value: string }) {
  const { colors } = usePreferences();
  return (
    <FeatureCard feature={feature} style={styles.stat}>
      {icon ? <MaterialIcons color={featureColors[feature].main} name={icon} size={18} /> : null}
      <Text numberOfLines={1} style={[styles.statValue, { color: colors.text }]}>
        {value}
      </Text>
      <Text numberOfLines={1} style={[styles.statLabel, { color: colors.muted }]}>
        {label}
      </Text>
    </FeatureCard>
  );
}

/** Row of TintStats with even spacing. */
export function StatRow({ children }: { children: ReactNode }) {
  return <View style={styles.statRow}>{children}</View>;
}

/** Compact horizontal empty state: badge, text and a small gradient button. */
export function EmptyCard({
  actionLabel,
  centered,
  feature,
  icon,
  onAction,
  style,
  text,
  title,
}: {
  actionLabel?: string;
  /** Big, centred layout (used by the wide website). */
  centered?: boolean;
  feature: FeatureName;
  icon: IconName;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
  text: string;
  title: string;
}) {
  const { colors } = usePreferences();
  if (centered) {
    return (
      <FeatureCard feature={feature} style={[styles.emptyCentered, style]}>
        <Badge feature={feature} icon={icon} size={64} />
        <Text style={[styles.emptyTitleBig, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.emptyText, styles.emptyTextCentered, { color: colors.muted }]}>{text}</Text>
        {actionLabel && onAction ? (
          <GradientButton feature={feature} icon="add" label={actionLabel} onPress={onAction} style={styles.emptyButton} />
        ) : null}
      </FeatureCard>
    );
  }
  return (
    <FeatureCard align="stretch" feature={feature} style={styles.empty}>
      <View style={styles.emptyRow}>
        <Badge feature={feature} icon={icon} size={44} />
        <View style={styles.flex}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
          <Text numberOfLines={2} style={[styles.emptyText, { color: colors.muted }]}>
            {text}
          </Text>
        </View>
      </View>
      {actionLabel && onAction ? <GradientButton compact feature={feature} icon="add" label={actionLabel} onPress={onAction} /> : null}
    </FeatureCard>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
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
    borderRadius: radius.xl,
    gap: spacing.sm,
    marginBottom: spacing.md,
    overflow: 'hidden',
    padding: spacing.lg,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  title: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  button: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    height: 46,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: spacing.lg,
  },
  buttonCompact: {
    height: 38,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  buttonTextCompact: {
    fontSize: 13,
  },
  bar: {
    alignSelf: 'stretch',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    overflow: 'hidden',
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
    gap: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  statValue: {
    fontSize: 18,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  empty: {
    gap: spacing.md,
  },
  emptyCentered: {
    gap: spacing.md,
    justifyContent: 'center',
    minHeight: 380,
    padding: spacing.xl,
  },
  emptyTitleBig: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  emptyTextCentered: {
    maxWidth: 420,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: spacing.sm,
    minWidth: 260,
  },
  emptyRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
});
