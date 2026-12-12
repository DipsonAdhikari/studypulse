export type AppColorScheme = 'dark' | 'light';
export type AccentName =
  | 'teal'
  | 'violet'
  | 'sunset'
  | 'forest'
  | 'blue'
  | 'indigo'
  | 'rose'
  | 'amber'
  | 'slate'
  | 'aurora'
  | 'ember'
  | 'ocean'
  | 'berry'
  | 'lagoon';

const neutrals = {
  light: {
    background: '#F2F4FA',
    border: '#E3E7F0',
    card: '#FFFFFF',
    danger: '#E5484D',
    dangerSoft: '#FDECEC',
    elevated: '#EBEEF6',
    heroMuted: 'rgba(255, 255, 255, 0.78)',
    heroText: '#FFFFFF',
    muted: '#5A6377',
    overlay: 'rgba(12, 16, 30, 0.45)',
    success: '#16A34A',
    successSoft: '#DCFCE7',
    subtle: '#99A1B3',
    text: '#111726',
    warning: '#D97706',
    warningSoft: '#FEF3C7',
  },
  dark: {
    background: '#080B13',
    border: '#222A3B',
    card: '#111725',
    danger: '#F87171',
    dangerSoft: '#3A1A1D',
    elevated: '#1A2133',
    heroMuted: 'rgba(255, 255, 255, 0.78)',
    heroText: '#FFFFFF',
    muted: '#9AA3B7',
    overlay: 'rgba(0, 0, 0, 0.6)',
    success: '#4ADE80',
    successSoft: '#123222',
    subtle: '#5E6880',
    text: '#F3F5FA',
    warning: '#FBBF24',
    warningSoft: '#3A2A0A',
  },
} as const;

/** Each Today feature has its own colour identity: [bright stop, deep stop] and a soft card tint. */
export const featureColors = {
  water: { deep: '#2563EB', main: '#0EA5E9', tint: { dark: ['#0B2239', '#0E1A36'], light: ['#E3F4FF', '#E6EDFF'] } },
  screen: { deep: '#C026D3', main: '#8B5CF6', tint: { dark: ['#1E1538', '#2A1233'], light: ['#F1EBFF', '#FCE8F6'] } },
  jog: { deep: '#E11D48', main: '#F97316', tint: { dark: ['#2B170C', '#2D1019'], light: ['#FFF0E3', '#FFE6EA'] } },
  sleep: { deep: '#4338CA', main: '#6366F1', tint: { dark: ['#141838', '#1B1336'], light: ['#E9EBFF', '#F0E8FF'] } },
  habits: { deep: '#0F766E', main: '#22C55E', tint: { dark: ['#0D2A22', '#0B2427'], light: ['#E3F9EC', '#DFF5F2'] } },
  focus: { deep: '#BE185D', main: '#F43F5E', tint: { dark: ['#2D1020', '#2A0F24'], light: ['#FFE8EE', '#FCE7F3'] } },
  todo: { deep: '#0369A1', main: '#06B6D4', tint: { dark: ['#0A2530', '#0B1E33'], light: ['#E0F7FB', '#E2EEFD'] } },
  care: { deep: '#0D9488', main: '#14B8A6', tint: { dark: ['#0A2826', '#0C2230'], light: ['#DDF7F2', '#E3F3F8'] } },
  gold: { deep: '#EA580C', main: '#F59E0B', tint: { dark: ['#2C210A', '#2C160C'], light: ['#FFF5DB', '#FFEBDD'] } },
  slate: { deep: '#334155', main: '#64748B', tint: { dark: ['#161C28', '#141A26'], light: ['#EEF1F6', '#EAEEF5'] } },
} as const;

export type FeatureName = keyof typeof featureColors;

type AccentColors = {
  accent: string;
  accentSoft: string;
  hero: string;
  iconSoft: string;
  onPrimary: string;
  primary: string;
  primaryDark: string;
  primaryOnSoft: string;
  primarySoft: string;
};

type Palette = { gradient?: readonly [string, string]; label: string; swatch: string } & Record<AppColorScheme, AccentColors>;

/** Compact palette builder: [primary, primaryDark, soft, onSoft, onPrimary] per scheme. */
function make(
  label: string,
  swatch: string,
  light: [string, string, string, string, string?],
  dark: [string, string, string, string, string],
  gradient?: readonly [string, string],
): Palette {
  const side = ([primary, primaryDark, soft, onSoft, onPrimary]: (string | undefined)[], scheme: AppColorScheme): AccentColors => ({
    accent: scheme === 'light' ? '#F59E0B' : '#FBBF24',
    accentSoft: scheme === 'light' ? '#FEF3C7' : '#3A2A0A',
    hero: primaryDark!,
    iconSoft: soft!,
    onPrimary: onPrimary ?? '#FFFFFF',
    primary: primary!,
    primaryDark: primaryDark!,
    primaryOnSoft: onSoft!,
    primarySoft: soft!,
  });
  return { dark: side(dark, 'dark'), gradient, label, light: side(light, 'light'), swatch };
}

export const accentPalettes: Record<AccentName, Palette> = {
  teal: {
    label: 'Teal',
    swatch: '#14B8A6',
    light: {
      accent: '#F59E0B',
      accentSoft: '#FEF3C7',
      hero: '#0F766E',
      iconSoft: '#D5F3EF',
      onPrimary: '#FFFFFF',
      primary: '#0D9488',
      primaryDark: '#115E59',
      primaryOnSoft: '#0F766E',
      primarySoft: '#D5F3EF',
    },
    dark: {
      accent: '#FBBF24',
      accentSoft: '#3A2A0A',
      hero: '#115E59',
      iconSoft: '#12322F',
      onPrimary: '#042F2B',
      primary: '#2DD4BF',
      primaryDark: '#14B8A6',
      primaryOnSoft: '#5EEAD4',
      primarySoft: '#12322F',
    },
  },
  violet: {
    label: 'Violet',
    swatch: '#8B5CF6',
    light: {
      accent: '#F59E0B',
      accentSoft: '#FEF3C7',
      hero: '#5B21B6',
      iconSoft: '#EDE7FE',
      onPrimary: '#FFFFFF',
      primary: '#7C3AED',
      primaryDark: '#5B21B6',
      primaryOnSoft: '#6D28D9',
      primarySoft: '#EDE7FE',
    },
    dark: {
      accent: '#FBBF24',
      accentSoft: '#3A2A0A',
      hero: '#4C1D95',
      iconSoft: '#271B45',
      onPrimary: '#1A0B3B',
      primary: '#A78BFA',
      primaryDark: '#8B5CF6',
      primaryOnSoft: '#C4B5FD',
      primarySoft: '#271B45',
    },
  },
  sunset: {
    label: 'Sunset',
    swatch: '#F97316',
    light: {
      accent: '#0D9488',
      accentSoft: '#D5F3EF',
      hero: '#C2410C',
      iconSoft: '#FFEDD5',
      onPrimary: '#FFFFFF',
      primary: '#EA580C',
      primaryDark: '#C2410C',
      primaryOnSoft: '#C2410C',
      primarySoft: '#FFEDD5',
    },
    dark: {
      accent: '#2DD4BF',
      accentSoft: '#12322F',
      hero: '#9A3412',
      iconSoft: '#3B1D0C',
      onPrimary: '#2A1205',
      primary: '#FB923C',
      primaryDark: '#F97316',
      primaryOnSoft: '#FDBA74',
      primarySoft: '#3B1D0C',
    },
  },
  forest: {
    label: 'Forest',
    swatch: '#65A30D',
    light: {
      accent: '#F59E0B',
      accentSoft: '#FEF3C7',
      hero: '#3F6212',
      iconSoft: '#ECFCCB',
      onPrimary: '#FFFFFF',
      primary: '#4D7C0F',
      primaryDark: '#3F6212',
      primaryOnSoft: '#3F6212',
      primarySoft: '#ECFCCB',
    },
    dark: {
      accent: '#FBBF24',
      accentSoft: '#3A2A0A',
      hero: '#365314',
      iconSoft: '#1F2E0B',
      onPrimary: '#172305',
      primary: '#A3E635',
      primaryDark: '#84CC16',
      primaryOnSoft: '#BEF264',
      primarySoft: '#1F2E0B',
    },
  },
  blue: make('Blue', '#3B82F6', ['#2563EB', '#1D4ED8', '#DBEAFE', '#1D4ED8'], ['#60A5FA', '#1E40AF', '#172554', '#93C5FD', '#0B1B3F']),
  indigo: make('Indigo', '#6366F1', ['#4F46E5', '#4338CA', '#E0E7FF', '#4338CA'], ['#818CF8', '#3730A3', '#1E1B4B', '#A5B4FC', '#14123A']),
  rose: make('Rose', '#F43F5E', ['#E11D48', '#BE123C', '#FFE4E6', '#BE123C'], ['#FB7185', '#9F1239', '#3B0A16', '#FDA4AF', '#3B0A16']),
  amber: make('Amber', '#F59E0B', ['#D97706', '#B45309', '#FEF3C7', '#B45309'], ['#FBBF24', '#92400E', '#3A2A0A', '#FCD34D', '#2A1A02']),
  slate: make('Graphite', '#64748B', ['#334155', '#1E293B', '#E2E8F0', '#1E293B'], ['#CBD5E1', '#334155', '#1E293B', '#E2E8F0', '#0F172A']),
  aurora: make(
    'Aurora',
    '#14B8A6',
    ['#0D9488', '#4F46E5', '#DDF4F1', '#0F766E'],
    ['#2DD4BF', '#4338CA', '#12322F', '#5EEAD4', '#042F2B'],
    ['#14B8A6', '#6366F1'],
  ),
  ember: make(
    'Ember',
    '#F97316',
    ['#EA580C', '#DB2777', '#FFEDD5', '#C2410C'],
    ['#FB923C', '#BE185D', '#3B1D0C', '#FDBA74', '#2A1205'],
    ['#F97316', '#EC4899'],
  ),
  ocean: make(
    'Ocean',
    '#06B6D4',
    ['#0891B2', '#1D4ED8', '#CFFAFE', '#0E7490'],
    ['#22D3EE', '#1E40AF', '#083344', '#67E8F9', '#042F3A'],
    ['#06B6D4', '#3B82F6'],
  ),
  berry: make(
    'Berry',
    '#D946EF',
    ['#C026D3', '#7C3AED', '#FAE8FF', '#A21CAF'],
    ['#E879F9', '#6D28D9', '#3B0A45', '#F0ABFC', '#2E0636'],
    ['#D946EF', '#7C3AED'],
  ),
  lagoon: make(
    'Lagoon',
    '#22C55E',
    ['#16A34A', '#0891B2', '#DCFCE7', '#15803D'],
    ['#4ADE80', '#0E7490', '#123222', '#86EFAC', '#052E16'],
    ['#22C55E', '#06B6D4'],
  ),
};

export type AppColors = { [K in keyof (typeof neutrals)['light']]: string } & AccentColors & {
  /** Hero / primary-button fill: two stops (equal for solid palettes). */
  gradient: readonly [string, string];
  isGradient: boolean;
};

export function buildColors(scheme: AppColorScheme, accent: AccentName): AppColors {
  const palette = accentPalettes[accent] ?? accentPalettes.teal;
  const colors = palette[scheme];
  return {
    ...neutrals[scheme],
    ...colors,
    gradient: palette.gradient ?? [palette.light.primary, palette.light.hero],
    isGradient: !!palette.gradient,
  };
}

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

/** Space reserved at the bottom of tab screens so content clears the floating dock. */
export const DOCK_CLEARANCE = 112;

export const subjectColorOptions = [
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#EA580C',
  '#CA8A04',
  '#16A34A',
  '#475569',
];
