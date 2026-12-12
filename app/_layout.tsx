import '@/lib/screen-time-task';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AuthProvider } from '@/contexts/auth-context';
import { HabitsProvider } from '@/contexts/habits-context';
import { PreferencesProvider, usePreferences } from '@/contexts/preferences-context';
import { ProfileProvider } from '@/contexts/profile-context';
import { CareProvider } from '@/contexts/care-context';
import { WaterProvider } from '@/contexts/water-context';
import { configureNotifications } from '@/lib/reminders';
import { LinearGradient } from 'expo-linear-gradient';
import { PropsWithChildren } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

configureNotifications();

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <WebFrame>
        <PreferencesProvider>
          <RootLayoutShell />
        </PreferencesProvider>
      </WebFrame>
    </GestureHandlerRootView>
  );
}

const PHONE_WIDTH = 460;

/**
 * Website only: on screens wider than a phone, show the app in a centred phone-width
 * column on the brand gradient instead of stretching it. The Android app renders children as-is.
 */
function WebFrame({ children }: PropsWithChildren) {
  const { width } = useWindowDimensions();

  if (Platform.OS !== 'web' || width <= PHONE_WIDTH + 40) {
    return <>{children}</>;
  }

  return (
    <View style={styles.webBackdrop}>
      <LinearGradient
        colors={['#6D28D9', '#4C1D95', '#2E1065']}
        end={{ x: 0.7, y: 1 }}
        start={{ x: 0.3, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.webPhone}>{children}</View>
    </View>
  );
}

function RootLayoutShell() {
  const { resolvedColorScheme } = usePreferences();

  return (
    <ThemeProvider value={resolvedColorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <ProfileProvider>
          <HabitsProvider>
            <WaterProvider>
            <CareProvider>
              <Stack screenOptions={{ animation: 'slide_from_right', animationDuration: 220, headerShown: false }}>
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="habit/[id]" />
                <Stack.Screen name="todos" />
                <Stack.Screen name="screen-time" />
                <Stack.Screen name="sleep" />
                <Stack.Screen name="runs" />
                <Stack.Screen name="care" />
              </Stack>
            </CareProvider>
            </WaterProvider>
          </HabitsProvider>
          <StatusBar style={resolvedColorScheme === 'dark' ? 'light' : 'dark'} />
        </ProfileProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  webBackdrop: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: 24,
  },
  webPhone: {
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 28,
    borderWidth: 1,
    boxShadow: '0 20px 60px rgba(0,0,0,0.45)',
    flex: 1,
    maxWidth: PHONE_WIDTH,
    overflow: 'hidden',
    width: '100%',
  },
});
