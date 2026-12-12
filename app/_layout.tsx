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
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

configureNotifications();

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <PreferencesProvider>
        <RootLayoutShell />
      </PreferencesProvider>
    </GestureHandlerRootView>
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
});
