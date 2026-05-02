import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AuthProvider } from '@/contexts/auth-context';
import { PreferencesProvider, usePreferences } from '@/contexts/preferences-context';
import { ProfileProvider } from '@/contexts/profile-context';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <PreferencesProvider>
      <RootLayoutShell />
    </PreferencesProvider>
  );
}

function RootLayoutShell() {
  const { resolvedColorScheme } = usePreferences();

  return (
    <ThemeProvider value={resolvedColorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <ProfileProvider>
          <Stack>
            <Stack.Screen name="(auth)" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="subject/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          </Stack>
          <StatusBar style={resolvedColorScheme === 'dark' ? 'light' : 'dark'} />
        </ProfileProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
