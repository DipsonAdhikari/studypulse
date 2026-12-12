import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { CareCard } from '@/components/care-card';
import { HydrationCard, JogCard, QuoteCard, ScreenTimeCard, SleepCard } from '@/components/today-cards';
import { IconButton } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';
import { useWater } from '@/contexts/water-context';
import { useWideWeb } from '@/hooks/use-wide-web';
import { formatLongDate, getGreeting } from '@/lib/date';
import { quoteOfTheDay } from '@/lib/quotes';

export default function TodayScreen() {
  const { resolvedColorScheme, setThemePreference } = usePreferences();
  const { fullName } = useProfile();
  const { refresh: refreshWater } = useWater();
  const [now, setNow] = useState(() => new Date());
  const isWideWeb = useWideWeb();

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
      {isWideWeb ? (
        // Website on a wide screen: the cards in a two-by-two grid (screen time is phone-only).
        <View style={styles.grid}>
          <View style={styles.cell}>
            <HydrationCard centered style={styles.cellCard} />
          </View>
          <View style={styles.cell}>
            <CareCard style={styles.cellCard} />
          </View>
          <View style={styles.cell}>
            <JogCard style={styles.cellCard} />
          </View>
          <View style={styles.cell}>
            <SleepCard style={styles.cellCard} />
          </View>
        </View>
      ) : (
        <>
          <HydrationCard />
          {/* Screen time reads Android usage data, so the website leaves it out. */}
          {Platform.OS === 'web' ? null : <ScreenTimeCard />}
          <View style={styles.pair}>
            <JogCard />
            <SleepCard />
          </View>
          <CareCard />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    alignItems: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  cell: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 300,
  },
  cellCard: {
    flex: 1,
    justifyContent: 'center',
    marginBottom: 0,
    minHeight: 250,
  },
  pair: {
    flexDirection: 'row',
    gap: spacing.md,
  },
});
