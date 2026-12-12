import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import type { MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import type { IconName } from '@/components/ui/primitives';
import { usePreferences } from '@/contexts/preferences-context';

export type DockItem = { icon: IconName; iconActive: IconName; label: string; name: string };

/**
 * Floating frosted pill. Every tab shows its icon over its label; the active one sits on a
 * soft rounded highlight. Routes not listed in `items` are hidden.
 */
export function Dock({ emitter, insets, items, navigateToTab, position, state }: MaterialTopTabBarProps & { items: DockItem[] }) {
  const { colors, resolvedColorScheme } = usePreferences();
  const focusedName = state.routes[state.index]?.name;
  const dark = resolvedColorScheme === 'dark';
  const palette = dark
    ? { active: `${colors.primary}2E`, bar: '#141824', idle: `${colors.primary}B3`, on: colors.primary }
    : { active: colors.primarySoft, bar: 'rgba(255,255,255,0.96)', idle: '#5A6377', on: colors.primaryOnSoft };

  const visible = items.flatMap((item) => {
    const route = state.routes.find((candidate) => candidate.name === item.name);
    return route ? [{ item, key: route.key }] : [];
  });
  const focusedIndex = Math.max(0, visible.findIndex(({ item }) => item.name === focusedName));

  const [width, setWidth] = useState(0);
  const slot = width > 0 ? (width - DOCK_PADDING * 2) / visible.length : 0;
  const scrubbing = useRef(-1);

  function open(index: number) {
    const target = visible[index];
    if (!target || target.item.name === focusedName) return;
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
    const event = emitter.emit({ canPreventDefault: true, target: target.key, type: 'tabPress' });
    if (!event.defaultPrevented) navigateToTab(target.key);
  }

  function scrubTo(x: number) {
    if (!slot) return;
    const index = Math.min(visible.length - 1, Math.max(0, Math.floor((x - DOCK_PADDING) / slot)));
    if (index === scrubbing.current) return;
    scrubbing.current = index;
    open(index);
  }

  // Slide a finger along the dock to move through the tabs.
  const scrub = usePanGesture({
    activeOffsetX: [-8, 8],
    onActivate: (event) => scrubTo(event.x),
    onFinalize: () => {
      scrubbing.current = -1;
    },
    onUpdate: (event) => scrubTo(event.x),
    runOnJS: true,
  });

  // The highlight is tied straight to the pager position, so it moves with the finger and stops when the page does.
  const highlightX = Animated.multiply(position, slot);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <GestureDetector gesture={scrub}>
        <View
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={[
            styles.dock,
            { backgroundColor: palette.bar, borderColor: dark ? 'rgba(255,255,255,0.06)' : 'transparent', shadowOpacity: dark ? 0.45 : 0.14 },
          ]}>
          {slot ? <Animated.View style={[styles.highlight, { backgroundColor: palette.active, transform: [{ translateX: highlightX }], width: slot }]} /> : null}
          {visible.map(({ item, key }, index) => {
            const focused = index === focusedIndex;
            return (
              <Pressable
                key={item.name}
                accessibilityLabel={item.label}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                onLongPress={() => emitter.emit({ target: key, type: 'tabLongPress' })}
                onPress={() => {
                  if (focused) emitter.emit({ canPreventDefault: true, target: key, type: 'tabPress' });
                  else open(index);
                }}
                style={styles.item}>
                <MaterialIcons color={focused ? palette.on : palette.idle} name={focused ? item.iconActive : item.icon} size={25} />
                <Text numberOfLines={1} style={[styles.label, { color: focused ? palette.on : palette.idle }, focused && styles.labelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GestureDetector>
    </View>
  );
}

const DOCK_PADDING = 6;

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
    borderWidth: 1,
    elevation: 14,
    flexDirection: 'row',
    maxWidth: 460,
    padding: DOCK_PADDING,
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
    height: 58,
    left: DOCK_PADDING,
    position: 'absolute',
    top: DOCK_PADDING,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
  labelActive: {
    fontWeight: '800',
  },
});
