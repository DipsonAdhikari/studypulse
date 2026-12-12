import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CareCard } from '@/components/care-card';
import { HydrationCard, JogCard, QuoteCard, ScreenTimeCard, SleepCard } from '@/components/today-cards';
import { IconButton } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';
import { useWater } from '@/contexts/water-context';
import { formatLongDate, getGreeting } from '@/lib/date';
import { quoteOfTheDay } from '@/lib/quotes';

export default function TodayScreen() {
  const { resolvedColorScheme, setThemePreference } = usePreferences();
  const { fullName } = useProfile();
  const { refresh: refreshWater } = useWater();
  const [now, setNow] = useState(() => new Date());

  // Keep the greeting and date fresh if the app stays open.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const firstName = fullName.split(' ')[0];
  const isDark = resolvedColorScheme === 'dark';

  return (
    <Screen onRefresh={() => refreshWater()}>
      <ScreenHeader
        compact
        eyebrow={formatLongDate(now)}
        right={
          <IconButton
            accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            icon={isDark ? 'light-mode' : 'dark-mode'}
            onPress={() => setThemePreference(isDark ? 'light' : 'dark')}
          />
        }
        title={firstName ? `${getGreeting(now)}, ${firstName}` : getGreeting(now)}
      />

      <QuoteCard quote={quoteOfTheDay(now)} />
      <HydrationCard />
      <ScreenTimeCard />
      <View style={styles.pair}>
        <JogCard />
        <SleepCard />
      </View>
      <CareCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pair: {
    flexDirection: 'row',
    gap: spacing.md,
  },
});
