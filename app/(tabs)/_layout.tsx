import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';

import { AuthLoadingScreen } from '@/components/auth-loading-screen';
import { HapticTab } from '@/components/haptic-tab';
import { IconName } from '@/components/ui/primitives';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';

function tabIcon(name: IconName) {
  function TabIcon({ color }: { color: string }) {
    return <MaterialIcons color={color} name={name} size={24} />;
  }

  return TabIcon;
}

export default function TabLayout() {
  const { isLoading, session } = useAuth();
  const { colors } = usePreferences();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primary,
        tabBarButton: HapticTab,
        tabBarInactiveTintColor: colors.subtle,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          elevation: 0,
        },
      }}>
      <Tabs.Screen name="index" options={{ tabBarIcon: tabIcon('home'), title: 'Home' }} />
      <Tabs.Screen name="tasks" options={{ tabBarIcon: tabIcon('check-circle'), title: 'Tasks' }} />
      <Tabs.Screen name="timer" options={{ tabBarIcon: tabIcon('timer'), title: 'Focus' }} />
      <Tabs.Screen name="planner" options={{ tabBarIcon: tabIcon('event-note'), title: 'Planner' }} />
      <Tabs.Screen name="stats" options={{ tabBarIcon: tabIcon('insights'), title: 'Stats' }} />
      <Tabs.Screen name="settings" options={{ tabBarIcon: tabIcon('settings'), title: 'Settings' }} />
      <Tabs.Screen name="subjects" options={{ href: null, title: 'Subjects' }} />
    </Tabs>
  );
}
