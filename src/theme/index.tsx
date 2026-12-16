import { createContext, use, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import type { ThemeMode } from '../domain/types';

const dark = {
  bg: '#101210', surface: '#191D19', raised: '#232823', line: '#2E352E', text: '#F7F8F4', muted: '#A4ADA2',
  /** Fills. Always paired with `onAccent` text. */
  accent: '#C5F467', onAccent: '#101210', warm: '#FF985C', onWarm: '#101210',
  /** Accent and warm as text or thin lines, tuned for contrast on the background. */
  accentText: '#C5F467', warmText: '#FF985C',
};
export type Colors = typeof dark;
const light: Colors = {
  bg: '#F5F6F1', surface: '#FFFFFF', raised: '#E8EBE1', line: '#D9DDD1', text: '#101210', muted: '#566054',
  accent: '#C5F467', onAccent: '#101210', warm: '#FF985C', onWarm: '#101210', accentText: '#456108', warmText: '#9C420C',
};
export const palettes = { dark, light };

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36, xxxl: 56 } as const;
export const radius = { s: 8, m: 14, l: 22, full: 999 } as const;
export const GUTTER = 20;
/** Smallest comfortable target between sets: bigger than the platform minimum. */
export const TOUCH = 56;

const D = { x: 'BarlowCondensed_700Bold', s: 'BarlowCondensed_600SemiBold' };
const B = { r: 'Barlow_400Regular', m: 'Barlow_500Medium', s: 'Barlow_600SemiBold' };
export const fonts = { display: D.x, displaySemi: D.s, body: B.r, bodyMedium: B.m, bodySemi: B.s };

/** `scale` caps Dynamic Type so large numerals grow without breaking the layout. Body text can reach 2x. */
export const type = {
  giant: { fontFamily: D.x, fontSize: 124, lineHeight: 118, letterSpacing: -2, scale: 1.15 },
  hero: { fontFamily: D.x, fontSize: 76, lineHeight: 76, letterSpacing: -1, scale: 1.2 },
  display: { fontFamily: D.x, fontSize: 46, lineHeight: 47, letterSpacing: -0.4, scale: 1.3 },
  title: { fontFamily: D.s, fontSize: 32, lineHeight: 35, letterSpacing: 0, scale: 1.4 },
  heading: { fontFamily: D.s, fontSize: 24, lineHeight: 28, letterSpacing: 0.1, scale: 1.6 },
  body: { fontFamily: B.r, fontSize: 17, lineHeight: 24, letterSpacing: 0, scale: 2 },
  strong: { fontFamily: B.s, fontSize: 17, lineHeight: 24, letterSpacing: 0, scale: 2 },
  small: { fontFamily: B.m, fontSize: 15, lineHeight: 21, letterSpacing: 0, scale: 2 },
  caption: { fontFamily: B.m, fontSize: 13, lineHeight: 18, letterSpacing: 0.1, scale: 2 },
} as const;
export type Variant = keyof typeof type;

const ThemeContext = createContext<{ c: Colors; mode: 'dark' | 'light' }>({ c: dark, mode: 'dark' });
export const useTheme = () => use(ThemeContext);

export function ThemeProvider({ mode, children }: { mode: ThemeMode; children: ReactNode }) {
  const system = useColorScheme();
  const resolved = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
  return <ThemeContext value={{ c: palettes[resolved], mode: resolved }}>{children}</ThemeContext>;
}
