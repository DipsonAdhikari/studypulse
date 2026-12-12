import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import { AppColors, AppColorScheme, appTheme } from '@/constants/app-theme';

export type ThemePreference = 'dark' | 'light' | 'system';

export type TimerPreferences = {
  dailyGoalMinutes: number;
  focusMinutes: number;
  longBreakMinutes: number;
  shortBreakMinutes: number;
};

type PreferencesContextValue = {
  colors: AppColors;
  isLoadingPreferences: boolean;
  resolvedColorScheme: AppColorScheme;
  setThemePreference: (themePreference: ThemePreference) => Promise<void>;
  themePreference: ThemePreference;
  timerPreferences: TimerPreferences;
  updateTimerPreferences: (timerPreferences: TimerPreferences) => Promise<void>;
};

const PREFERENCES_KEY = 'studypulse.preferences';
const defaultTimerPreferences: TimerPreferences = {
  dailyGoalMinutes: 120,
  focusMinutes: 25,
  longBreakMinutes: 15,
  shortBreakMinutes: 5,
};

const PreferencesContext = createContext<PreferencesContextValue | undefined>(undefined);

export function PreferencesProvider({ children }: PropsWithChildren) {
  const systemColorScheme = useColorScheme();
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [timerPreferences, setTimerPreferences] =
    useState<TimerPreferences>(defaultTimerPreferences);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);

  const resolvedColorScheme: AppColorScheme =
    themePreference === 'system' ? (systemColorScheme === 'dark' ? 'dark' : 'light') : themePreference;

  useEffect(() => {
    let mounted = true;

    async function loadPreferences() {
      const savedPreferences = await AsyncStorage.getItem(PREFERENCES_KEY);

      if (!mounted) {
        return;
      }

      if (savedPreferences) {
        const parsedPreferences = JSON.parse(savedPreferences) as Partial<{
          themePreference: ThemePreference;
          timerPreferences: Partial<TimerPreferences>;
        }>;

        if (parsedPreferences.themePreference) {
          setThemePreferenceState(parsedPreferences.themePreference);
        }

        if (parsedPreferences.timerPreferences) {
          setTimerPreferences({
            ...defaultTimerPreferences,
            ...parsedPreferences.timerPreferences,
          });
        }
      }

      setIsLoadingPreferences(false);
    }

    loadPreferences();

    return () => {
      mounted = false;
    };
  }, []);

  async function persistPreferences(
    nextThemePreference: ThemePreference,
    nextTimerPreferences: TimerPreferences,
  ) {
    await AsyncStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        themePreference: nextThemePreference,
        timerPreferences: nextTimerPreferences,
      }),
    );
  }

  const value = useMemo<PreferencesContextValue>(
    () => ({
      colors: appTheme[resolvedColorScheme],
      isLoadingPreferences,
      resolvedColorScheme,
      async setThemePreference(nextThemePreference) {
        setThemePreferenceState(nextThemePreference);
        await persistPreferences(nextThemePreference, timerPreferences);
      },
      themePreference,
      timerPreferences,
      async updateTimerPreferences(nextTimerPreferences) {
        const normalizedPreferences = {
          dailyGoalMinutes: Math.max(5, Math.round(nextTimerPreferences.dailyGoalMinutes)),
          focusMinutes: Math.max(1, Math.round(nextTimerPreferences.focusMinutes)),
          longBreakMinutes: Math.max(1, Math.round(nextTimerPreferences.longBreakMinutes)),
          shortBreakMinutes: Math.max(1, Math.round(nextTimerPreferences.shortBreakMinutes)),
        };

        setTimerPreferences(normalizedPreferences);
        await persistPreferences(themePreference, normalizedPreferences);
      },
    }),
    [isLoadingPreferences, resolvedColorScheme, themePreference, timerPreferences],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }

  return context;
}
