/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0F172A',
    background: '#F8FAFC',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#F1F5F9',
    textSecondary: '#64748B',
    primary: '#4F46E5', // Indigo Accent
    accent: '#06B6D4', // Cyan
    emerald: '#10B981', // Emerald Green
    rose: '#EF4444', // Rose Red
    warning: '#F59E0B', // Amber Yellow
    cardBackground: 'rgba(255, 255, 255, 0.8)',
    cardBorder: 'rgba(226, 232, 240, 0.8)',
    glowColor: 'rgba(79, 70, 229, 0.15)',
  },
  dark: {
    text: '#F8FAFC',
    background: '#090D16', // Sleek deep space dark mode
    backgroundElement: '#131B2E', // Glass card dark mode
    backgroundSelected: '#1E293B',
    textSecondary: '#94A3B8',
    primary: '#6366F1', // Light Indigo
    accent: '#22D3EE', // Light Cyan
    emerald: '#34D399', // Light Emerald
    rose: '#FB7185', // Light Rose
    warning: '#FBBF24', // Light Amber
    cardBackground: 'rgba(19, 27, 46, 0.7)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
    glowColor: 'rgba(99, 102, 241, 0.25)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
