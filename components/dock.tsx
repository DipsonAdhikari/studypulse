import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { IconName } from '@/components/ui/primitives';
import { usePreferences } from '@/contexts/preferences-context';

export type DockItem = { icon: IconName; iconActive: IconName; label: string; name: string };

/**
 * Floating frosted pill. Every tab shows its icon over its label; the active one sits on a
 * soft rounded highlight. Routes not listed in `items` are hidden.
 */
export function Dock({ emitter, insets, items, navigateToTab, state }: BottomTabBarProps & { items: DockItem[] }) {
  const { colors, resolvedColorScheme } = usePreferences();
  const focusedName = state.routes[state.index]?.name;
  const dark = resolvedColorScheme === 'dark';
  const palette = dark
    ? { active: `${colors.primary}2E`, bar: 'rgba(36,38,48,0.94)', idle: `${colors.primary}B3`, on: colors.primary }
    : { active: colors.primarySoft, bar: 'rgba(255,255,255,0.96)', idle: '#5A6377', on: colors.primaryOnSoft };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={[styles.dock, { backgroundColor: palette.bar, shadowOpacity: dark ? 0.45 : 0.14 }]}>
        {items.map((item) => {
          const route = state.routes.find((candidate) => candidate.name === item.name);
          if (!route) return null;
          const focused = focusedName === item.name;

          function onPress() {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
            const event = emitter.emit({ canPreventDefault: true, target: route!.key, type: 'tabPress' });
            if (!focused && !event.defaultPrevented) navigateToTab(route!.key);
          }

          return (
            <Pressable
              key={item.name}
              accessibilityLabel={item.label}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              onLongPress={() => emitter.emit({ target: route.key, type: 'tabLongPress' })}
              onPress={onPress}
              style={styles.item}>
              {focused ? <Animated.View entering={FadeIn.duration(140)} style={[styles.highlight, { backgroundColor: palette.active }]} /> : null}
              <MaterialIcons color={focused ? palette.on : palette.idle} name={focused ? item.iconActive : item.icon} size={25} />
              <Text numberOfLines={1} style={[styles.label, { color: focused ? palette.on : palette.idle }, focused && styles.labelActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    bottom: 0,
    left: 0,
    paddingHorizontal: 14,
    position: 'absolute',
    right: 0,
  },
  dock: {
    borderRadius: 34,
    elevation: 14,
    flexDirection: 'row',
    maxWidth: 460,
    padding: 6,
    shadowColor: '#0F172A',
    shadowOffset: { height: 10, width: 0 },
    shadowRadius: 24,
    width: '100%',
  },
  item: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
    height: 58,
    justifyContent: 'center',
  },
  highlight: {
    borderRadius: 28,
    bottom: 0,
    left: 2,
    position: 'absolute',
    right: 2,
    top: 0,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
  labelActive: {
    fontWeight: '800',
  },
});
