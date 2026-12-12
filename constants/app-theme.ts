export type AppColorScheme = 'dark' | 'light';

export const appTheme = {
  light: {
    accent: '#10B981',
    accentSoft: '#D1FAE5',
    background: '#F5F6FA',
    border: '#E4E7EE',
    card: '#FFFFFF',
    danger: '#E5484D',
    dangerSoft: '#FDECEC',
    elevated: '#EEF0F5',
    heroMuted: 'rgba(255, 255, 255, 0.72)',
    heroText: '#FFFFFF',
    iconSoft: '#EEF0FF',
    muted: '#667085',
    onPrimary: '#FFFFFF',
    overlay: 'rgba(15, 23, 42, 0.45)',
    primary: '#4F46E5',
    primaryDark: '#3730A3',
    primaryOnSoft: '#4338CA',
    primarySoft: '#EEF0FF',
    subtle: '#98A2B3',
    success: '#12A26B',
    successSoft: '#DCF7EA',
    text: '#101828',
    warning: '#D97706',
    warningSoft: '#FEF3C7',
  },
  dark: {
    accent: '#34D399',
    accentSoft: '#0F3D2E',
    background: '#0B0B10',
    border: '#2A2A35',
    card: '#15151C',
    danger: '#F87171',
    dangerSoft: '#3A1A1F',
    elevated: '#1F1F28',
    heroMuted: 'rgba(255, 255, 255, 0.72)',
    heroText: '#FFFFFF',
    iconSoft: '#23233A',
    muted: '#A1A1AA',
    onPrimary: '#FFFFFF',
    overlay: 'rgba(0, 0, 0, 0.6)',
    primary: '#8B5CF6',
    primaryDark: '#5B21B6',
    primaryOnSoft: '#C4B5FD',
    primarySoft: '#2A2147',
    subtle: '#71717A',
    success: '#34D399',
    successSoft: '#0F3D2E',
    text: '#FAFAFA',
    warning: '#FBBF24',
    warningSoft: '#3A2A0A',
  },
} as const;

export type AppColors = (typeof appTheme)[AppColorScheme];

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const subjectColorOptions = [
  '#4F46E5',
  '#2563EB',
  '#0891B2',
  '#16A34A',
  '#CA8A04',
  '#EA580C',
  '#DB2777',
  '#7C3AED',
];
