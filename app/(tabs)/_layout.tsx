import { Redirect } from 'expo-router';
import { TopTabs as Tabs } from 'expo-router/js-top-tabs';
import React from 'react';

import { AuthLoadingScreen } from '@/components/auth-loading-screen';
import { CelebrationModal } from '@/components/celebration';
import { Dock, DockItem } from '@/components/dock';
import { WebSidebarTabs } from '@/components/web-sidebar';
import { WidgetSync } from '@/components/widget-sync';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { useWideWeb } from '@/hooks/use-wide-web';

const dockItems: DockItem[] = [
  { icon: 'wb-sunny', iconActive: 'wb-sunny', label: 'Today', name: 'index' },
  { icon: 'check-circle-outline', iconActive: 'check-circle', label: 'Habits', name: 'habits' },
  { icon: 'timer', iconActive: 'timer', label: 'Focus', name: 'timer' },
  { icon: 'insights', iconActive: 'insights', label: 'Insights', name: 'insights' },
  { icon: 'person-outline', iconActive: 'person', label: 'Me', name: 'settings' },
];

export default function TabLayout() {
  const { isLoading, session } = useAuth();
  const { colors } = usePreferences();
  const isWideWeb = useWideWeb();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  // Website on a laptop or desktop: sidebar navigation. The phone keeps the dock and pager.
  if (isWideWeb) {
    return (
      <>
        <WebSidebarTabs items={dockItems} />
        <CelebrationModal />
      </>
    );
  }

  return (
    <>
      <Tabs
        backBehavior="history"
        screenOptions={{
          // Keep every tab mounted next to the current one so a swipe reveals a ready page.
          lazy: false,
          sceneStyle: { backgroundColor: colors.background },
        }}
        tabBarPosition="bottom"
        tabBar={(props) => <Dock {...props} items={dockItems} />}>
        <Tabs.Screen name="index" options={{ title: 'Today' }} />
        <Tabs.Screen name="habits" options={{ title: 'Habits' }} />
        <Tabs.Screen name="timer" options={{ title: 'Focus' }} />
        <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
        <Tabs.Screen name="settings" options={{ title: 'Me' }} />
      </Tabs>
      <CelebrationModal />
      <WidgetSync />
    </>
  );
}
