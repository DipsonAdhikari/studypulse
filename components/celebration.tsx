import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Button } from '@/components/ui/primitives';
import { radius, spacing } from '@/constants/app-theme';
import { useHabits } from '@/contexts/habits-context';
import { usePreferences } from '@/contexts/preferences-context';
import { habitColor, nextBadge } from '@/lib/habits';

/** Pops up when a check-in reaches a streak badge. Mounted once in the tabs layout. */
export function CelebrationModal() {
  const { colors } = usePreferences();
  const { celebration, dismissCelebration } = useHabits();

  useEffect(() => {
    if (celebration && Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  }, [celebration]);

  if (!celebration) return null;

  const color = habitColor(celebration.habit);
  const upcoming = nextBadge(celebration.streak);

  return (
    <Modal animationType="fade" onRequestClose={dismissCelebration} transparent visible>
      <Pressable onPress={dismissCelebration} style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={[styles.card, { backgroundColor: colors.card }]}>
          <View style={[styles.badge, { backgroundColor: `${color}22`, borderColor: color }]}>
            <MaterialIcons color={color} name={celebration.badge.icon} size={48} />
          </View>
          <Text style={[styles.eyebrow, { color }]}>BADGE UNLOCKED</Text>
          <Text style={[styles.title, { color: colors.text }]}>{celebration.badge.title}</Text>
          <Text style={[styles.text, { color: colors.muted }]}>
            {celebration.streak} days in a row of {celebration.habit.title}. 🔥
          </Text>
          {upcoming ? (
            <Text style={[styles.next, { color: colors.subtle }]}>
              Next: {upcoming.title} at {upcoming.days} days
            </Text>
          ) : null}
          <Button label="Keep going" onPress={dismissCelebration} style={styles.button} />
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  card: {
    alignItems: 'center',
    borderRadius: radius.xl,
    maxWidth: 360,
    padding: spacing.xxl,
    width: '100%',
  },
  badge: {
    alignItems: 'center',
    borderRadius: 48,
    borderWidth: 3,
    height: 96,
    justifyContent: 'center',
    marginBottom: spacing.lg,
    width: 96,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 4,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  next: {
    fontSize: 13,
    marginTop: spacing.sm,
  },
  button: {
    alignSelf: 'stretch',
    marginTop: spacing.xl,
  },
});
