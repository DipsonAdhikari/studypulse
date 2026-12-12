import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import { AccentName, accentPalettes, AppColors, AppColorScheme, buildColors } from '@/constants/app-theme';

export type ThemePreference = 'dark' | 'light' | 'system';

export type TimerPreferences = {
  dailyGoalMinutes: number;
  focusMinutes: number;
  longBreakMinutes: number;
  shortBreakMinutes: number;
};

export type AppPreferences = {
  accent: AccentName;
  /** Local file URI of the profile photo, kept on this device only. */
  avatarUri: string | null;
  /** Bumped when a default changes so saved settings can be migrated once. */
  prefsVersion: number;
  /** Daily limit in minutes per app package name. */
  appLimits: Record<string, number>;
  dailyScreenLimitMinutes: number;
  eveningCheckIn: boolean;
  eveningCheckInTime: string;
  remindersEnabled: boolean;
  showTabLabels: boolean;
  themePreference: ThemePreference;
  timerPreferences: TimerPreferences;
  /** What one tap on the hydration card adds. */
  waterContainer: WaterContainer;
  waterGoalMl: number;
  waterServingMl: number;
  /** Sleep schedule, "HH:MM". */
  bedtime: string;
  wakeTime: string;
  sleepReminders: boolean;
};

export type WaterContainer = 'bottle' | 'glass';

type PreferencesContextValue = AppPreferences & {
  colors: AppColors;
  isLoadingPreferences: boolean;
  resolvedColorScheme: AppColorScheme;
  setThemePreference: (themePreference: ThemePreference) => Promise<void>;
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  updateTimerPreferences: (timerPreferences: TimerPreferences) => Promise<void>;
};

export const PREFERENCES_KEY = 'studypulse.preferences';

export const defaultPreferences: AppPreferences = {
  accent: 'violet',
  avatarUri: null,
  prefsVersion: 2,
  appLimits: {
    'com.facebook.katana': 30,
    'com.google.android.youtube': 60,
    'com.instagram.android': 30,
    'com.netflix.mediaclient': 60,
    'com.zhiliaoapp.musically': 30,
  },
  dailyScreenLimitMinutes: 180,
  eveningCheckIn: true,
  eveningCheckInTime: '21:00',
  remindersEnabled: true,
  showTabLabels: true,
  themePreference: 'system',
  timerPreferences: {
    dailyGoalMinutes: 120,
    focusMinutes: 25,
    longBreakMinutes: 15,
    shortBreakMinutes: 5,
  },
  waterContainer: 'glass',
  waterGoalMl: 2500,
  waterServingMl: 250,
  bedtime: '22:30',
  wakeTime: '06:30',
  sleepReminders: true,
};

function mergePreferences(parsed: Partial<AppPreferences>): AppPreferences {
  // v2 made Violet the default; move people still on the old Teal default across once.
  const legacyDefault = (parsed.prefsVersion ?? 1) < 2 && parsed.accent === 'teal';
  return {
    ...defaultPreferences,
    ...parsed,
    accent: !legacyDefault && parsed.accent && parsed.accent in accentPalettes ? parsed.accent : defaultPreferences.accent,
    prefsVersion: defaultPreferences.prefsVersion,
    appLimits: { ...defaultPreferences.appLimits, ...parsed.appLimits },
    timerPreferences: { ...defaultPreferences.timerPreferences, ...parsed.timerPreferences },
  };
}

/** Reads saved preferences outside React (used by the background screen-time check). */
export async function readStoredPreferences(): Promise<AppPreferences> {
  try {
    const saved = await AsyncStorage.getItem(PREFERENCES_KEY);
    return saved ? mergePreferences(JSON.parse(saved) as Partial<AppPreferences>) : defaultPreferences;
  } catch {
    return defaultPreferences;
  }
}

const PreferencesContext = createContext<PreferencesContextValue | undefined>(undefined);

export function PreferencesProvider({ children }: PropsWithChildren) {
  const systemColorScheme = useColorScheme();
  const [preferences, setPreferences] = useState<AppPreferences>(defaultPreferences);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);

  const resolvedColorScheme: AppColorScheme =
    preferences.themePreference === 'system'
      ? systemColorScheme === 'dark'
        ? 'dark'
        : 'light'
      : preferences.themePreference;

  useEffect(() => {
    let mounted = true;

    AsyncStorage.getItem(PREFERENCES_KEY)
      .then((saved) => {
        if (!mounted || !saved) {
          return;
        }

        setPreferences(mergePreferences(JSON.parse(saved) as Partial<AppPreferences>));
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) {
          setIsLoadingPreferences(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<PreferencesContextValue>(() => {
    async function updatePreferences(patch: Partial<AppPreferences>) {
      const next = { ...preferences, ...patch };
      setPreferences(next);
      await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
    }

    return {
      ...preferences,
      colors: buildColors(resolvedColorScheme, preferences.accent),
      isLoadingPreferences,
      resolvedColorScheme,
      setThemePreference: (themePreference) => updatePreferences({ themePreference }),
      updatePreferences,
      updateTimerPreferences: (timer) =>
        updatePreferences({
          timerPreferences: {
            dailyGoalMinutes: Math.max(5, Math.round(timer.dailyGoalMinutes)),
            focusMinutes: Math.max(1, Math.round(timer.focusMinutes)),
            longBreakMinutes: Math.max(1, Math.round(timer.longBreakMinutes)),
            shortBreakMinutes: Math.max(1, Math.round(timer.shortBreakMinutes)),
          },
        }),
    };
  }, [isLoadingPreferences, preferences, resolvedColorScheme]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }

  return context;
}
