import 'expo-sqlite/localStorage/install'; // needed before reading the saved appearance
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as SystemUI from 'expo-system-ui';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

// Baby pink palette with mint as the secondary color, in light and dark.
// Soft pinks are used for fills; deeper rose and mint are used for text and
// icons so everything stays readable.

export const lightColors = {
  // Surfaces
  bg: '#FFF6F8', // blush page background
  card: '#FFFFFF',
  line: '#F7E3EA', // dividers, empty progress tracks
  input: '#FFFFFF',

  // Text
  text: '#3B2731', // deep plum, softer than black
  muted: '#8E7480',
  faint: '#CDB6C0',

  // Pink (primary)
  accent: '#C24A74', // rose: links, icons, chart lines
  accentFill: '#F8C8D8', // baby pink: primary buttons, selected chips
  accentBorder: '#EFA9C0',
  accentSoft: '#FDE7EE', // tiles and subtle highlights
  onAccent: '#5E2440', // text on baby pink
  ring: '#EC8DAD', // calorie ring and calorie bars

  // Mint (secondary)
  mint: '#26876A', // text and icons
  mintFill: '#BFEBDD',
  mintSoft: '#E6F7F1',

  // States
  success: '#26876A',
  warning: '#D9962F',
  danger: '#C7364F',
  dangerSoft: '#FBE1E6',

  // Cycle tracking
  period: '#F29BB5',
  periodText: '#5E2440',

  // Nutrients and trackers
  protein: '#E0789A',
  carbs: '#4FB894',
  fat: '#A88BD6',
  water: '#3E8FB8',
  waterSoft: '#E4F2F9',
  exercise: '#26876A',

  shadow: '#B5627F',
};

export type Palette = typeof lightColors;

/** Dark mode: deep plum surfaces with brighter pink and mint so contrast stays high. */
export const darkColors: Palette = {
  bg: '#1A1216',
  card: '#261B21',
  line: '#3A2A32',
  input: '#2E2128',

  text: '#F8EEF2',
  muted: '#B8A1AC',
  faint: '#6E5A64',

  accent: '#F59AB8',
  accentFill: '#F4A6C0',
  accentBorder: '#F4A6C0',
  accentSoft: '#3A2530',
  onAccent: '#3A0F22',
  ring: '#F08BAE',

  mint: '#7FD8B8',
  mintFill: '#2F5A4C',
  mintSoft: '#1F3530',

  success: '#7FD8B8',
  warning: '#F2B65A',
  danger: '#FF7A8F',
  dangerSoft: '#3D1F27',

  period: '#E77FA0',
  periodText: '#2A0A18',

  protein: '#F28FB0',
  carbs: '#6FD3AE',
  fat: '#BFA6EE',
  water: '#8CCBEC',
  waterSoft: '#1D2E38',
  exercise: '#7FD8B8',

  shadow: '#000000',
};

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export function makeType(colors: Palette) {
  return {
    // No letter spacing on text styles: it breaks the joined letters of Persian script
    title: { fontSize: 28, fontWeight: '800' as const, color: colors.text },
    h2: { fontSize: 20, fontWeight: '700' as const, color: colors.text },
    h3: { fontSize: 16, fontWeight: '700' as const, color: colors.text },
    body: { fontSize: 15, color: colors.text },
    small: { fontSize: 13, color: colors.muted },
    tiny: { fontSize: 11, color: colors.muted, fontWeight: '600' as const },
    number: { fontVariant: ['tabular-nums' as const] },
  };
}

export type TypeScale = ReturnType<typeof makeType>;

// ---------- Appearance preference ----------

export type AppearancePref = 'system' | 'light' | 'dark';
const STORAGE_KEY = 'pulse.appearance.v1';

function savedAppearance(): AppearancePref {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    // storage unavailable
  }
  return 'system';
}

/** Tell the phone too, so alerts, the keyboard and switches match the app. */
function applyToSystem(pref: AppearancePref) {
  try {
    Appearance.setColorScheme(pref === 'system' ? 'unspecified' : pref);
  } catch {
    // older platforms: the app colors still follow the setting
  }
}

type Theme = {
  colors: Palette;
  type: TypeScale;
  dark: boolean;
  appearance: AppearancePref;
  setAppearance: (a: AppearancePref) => void;
};

const LIGHT = { colors: lightColors, type: makeType(lightColors) };
const DARK = { colors: darkColors, type: makeType(darkColors) };

const ThemeContext = createContext<Theme>({
  ...LIGHT,
  dark: false,
  appearance: 'system',
  setAppearance: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance, setState] = useState<AppearancePref>(savedAppearance);
  const system = useColorScheme();

  useEffect(() => {
    applyToSystem(appearance);
  }, [appearance]);

  const setAppearance = useCallback((a: AppearancePref) => {
    try {
      localStorage.setItem(STORAGE_KEY, a);
    } catch {
      // applies for this session only
    }
    setState(a);
  }, []);

  const dark = appearance === 'dark' || (appearance === 'system' && system === 'dark');

  // The window behind the app (seen briefly during screen changes on Android)
  useEffect(() => {
    SystemUI.setBackgroundColorAsync((dark ? darkColors : lightColors).bg).catch(() => {});
  }, [dark]);

  const value = useMemo<Theme>(
    () => ({ ...(dark ? DARK : LIGHT), dark, appearance, setAppearance }),
    [dark, appearance, setAppearance],
  );
  return createElement(ThemeContext.Provider, { value }, children);
}

export const useTheme = () => useContext(ThemeContext);

/**
 * Theme-aware StyleSheet: write styles as a function of the colors, then call
 * the returned hook inside the component.
 */
type Styles = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends Styles>(factory: (colors: Palette, type: TypeScale) => S & Styles) {
  const cache = new Map<Palette, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const { colors, type } = useTheme();
    let styles = cache.get(colors);
    if (!styles) {
      styles = StyleSheet.create<S>(factory(colors, type));
      cache.set(colors, styles);
    }
    return styles;
  };
}
