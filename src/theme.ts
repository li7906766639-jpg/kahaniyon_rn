import { createContext, useContext } from 'react';
import { Platform } from 'react-native';

export const palette = {
  dark: {
    bg: '#0d0d0f',
    surface: '#19191c',
    surface2: '#23262d',
    line: '#2a2a2f',
    text: '#f5f2ee',
    muted: '#8d8b89',
    bar: '#111114',
    gold: '#e7c26b',
    red: '#e5322d',
    redDim: '#7a1f1d',
    ai: '#242830',
    aiText: '#f1eeea',
    em: '#a9aebb',
  },
  light: {
    bg: '#f6f3ee',
    surface: '#ffffff',
    surface2: '#ebe8e2',
    line: '#dcd7cf',
    text: '#1b1a19',
    muted: '#6c6862',
    bar: '#ffffff',
    gold: '#8a5d00',
    red: '#e5322d',
    redDim: '#7a1f1d',
    ai: '#e6e9ef',
    aiText: '#1b1a19',
    em: '#5d6270',
  },
};

export type Palette = typeof palette.dark;

export const ThemeContext = createContext<Palette>(palette.dark);
export const useColors = (): Palette => useContext(ThemeContext);

/// Home screen ka gulabi rang (tabs, links, dots).
export const PINK = '#ff4d8d';

/// Abhi system ka serif font; baad me Yatra One font jodenge.
export const DISPLAY_FONT: string =
  Platform.select({
    ios: 'Georgia',
    android: 'serif',
    default: 'Georgia, serif',
  }) ?? 'serif';

/// Genre tiles ke rang: [background, icon].
export const GCOLOR: Record<string, [string, string]> = {
  romance: ['#8a2650', '#ffc2d9'],
  horror: ['#6a1f1f', '#f6b4b4'],
  crime: ['#1f4a7a', '#b5d4f4'],
  fantasy: ['#0f6e56', '#9fe1cb'],
};
