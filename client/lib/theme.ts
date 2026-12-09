import { DarkTheme, type Theme } from 'expo-router/react-navigation';
import { Easing } from 'react-native-reanimated';

/**
 * Raw colour values for places that can't use Tailwind classes
 * (navigation theme, icon `color` props, gradients, status bar).
 * Keep in sync with global.css.
 */
export const COLORS = {
  background: '#0E0E15',
  foreground: '#F4F0EB',
  card: '#171823',
  popover: '#1D1E2B',
  secondary: '#222333',
  border: '#2A2B3C',
  input: '#34364A',
  mutedForeground: '#8C8FAE',
  /** the one accent: active tab, focus, unread */
  rose: '#D64975',
  /** rose for small text and links on the dark background */
  roseSoft: '#EE7FA0',
  indigo: '#4A53A9',
  indigoDeep: '#152046',
  success: '#7DB99B',
  warning: '#D9B97C',
  destructive: '#F2685C',
};

/**
 * Tea's signature gradient (from the logo). `brand` for lines, rings and small marks on the dark
 * background; `deep` for large fills like the Create button, where it reads as a jewel rather than a stripe.
 */
export const GRADIENT = {
  brand: [COLORS.rose, COLORS.indigo] as const,
  deep: [COLORS.rose, COLORS.indigoDeep] as const,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};

/** Font family names (see tailwind.config.js). Use the Tailwind classes where you can. */
export const FONTS = {
  display: 'FrauncesSoft_400Regular',
  displayMedium: 'FrauncesSoft_500Medium',
  displayItalic: 'FrauncesSoft_400Regular_Italic',
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
};

/**
 * Spread onto every TextInput so the caret, selection handles and keyboard match the theme.
 * (Android otherwise uses its own teal/green caret, and iOS shows a light keyboard.)
 */
export const INPUT_COLORS = {
  cursorColor: COLORS.rose,
  selectionColor: 'rgba(214,73,117,0.35)',
  selectionHandleColor: COLORS.rose,
  keyboardAppearance: 'dark',
  placeholderTextColor: COLORS.mutedForeground,
} as const;

/** Pull-to-refresh spinner colours (iOS uses tintColor, Android uses colors + background). */
export const REFRESH_COLORS = {
  tintColor: COLORS.mutedForeground,
  colors: [COLORS.foreground],
  progressBackgroundColor: COLORS.popover,
};

/** One easing curve for the whole app: quick start, long soft landing. */
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

export const NAV_THEME: Theme = {
  ...DarkTheme,
  colors: {
    background: COLORS.background,
    border: COLORS.border,
    card: COLORS.background,
    notification: COLORS.rose,
    primary: COLORS.rose,
    text: COLORS.foreground,
  },
};
