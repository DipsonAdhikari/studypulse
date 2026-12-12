import { ReactNode, useState } from 'react';
import { RefreshControl, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Edge, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';


import { DOCK_CLEARANCE, spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';
import { useWideWeb } from '@/hooks/use-wide-web';

/** Standard page: safe area, scrolling, theme background and optional pull-to-refresh. */
export function Screen({
  children,
  contentStyle,
  edges = ['top', 'left', 'right'],
  onRefresh,
}: {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  edges?: Edge[];
  onRefresh?: () => Promise<unknown> | unknown;
}) {
  const { colors } = usePreferences();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  // Website on a wide screen: wider page and no room needed for the dock.
  const isWideWeb = useWideWeb();

  async function handleRefresh() {
    if (!onRefresh) {
      return;
    }

    setRefreshing(true);

    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: isWideWeb ? spacing.xxl : DOCK_CLEARANCE + insets.bottom },
          isWideWeb && styles.contentWide,
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              colors={[colors.primary]}
              onRefresh={handleRefresh}
              refreshing={refreshing}
              tintColor={colors.primary}
            />
          ) : undefined
        }
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function ScreenHeader({
  compact,
  eyebrow,
  left,
  right,
  subtitle,
  title,
}: {
  /** Smaller title, for long ones like the Today greeting. */
  compact?: boolean;
  eyebrow?: string;
  left?: ReactNode;
  right?: ReactNode;
  subtitle?: string;
  title: string;
}) {
  const { colors } = usePreferences();

  return (
    <View style={styles.header}>
      {left}
      <View style={styles.headerCopy}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: colors.primary }]}>{eyebrow}</Text> : null}
        <Text style={[styles.title, compact && styles.titleCompact, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    maxWidth: 720,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    width: '100%',
  },
  contentWide: {
    maxWidth: 1160,
    paddingHorizontal: 36,
    paddingTop: 28,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  headerCopy: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  titleCompact: {
    fontSize: 22,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
});
