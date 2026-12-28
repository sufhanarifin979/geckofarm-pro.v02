import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type AccentTheme = 'emerald' | 'ocean' | 'purple' | 'amber';

export interface AccentThemeOption {
  id: AccentTheme;
  name: string;
  description: string;
  hex: string;
  darkHex: string;
  softBg: string;
  ringHex: string;
}

export const ACCENT_THEMES: AccentThemeOption[] = [
  {
    id: 'emerald',
    name: 'Emerald Green',
    description: 'Default',
    hex: '#10b981',
    darkHex: '#059669',
    softBg: '#ecfdf5',
    ringHex: '#6ee7b7'
  },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    description: 'Calm & focused',
    hex: '#3985E8',
    darkHex: '#266ed1',
    softBg: '#eff6ff',
    ringHex: '#8bc0f7'
  },
  {
    id: 'purple',
    name: 'Royal Purple',
    description: 'Modern & refined',
    hex: '#9164DF',
    darkHex: '#7a49cc',
    softBg: '#f5f2fd',
    ringHex: '#be9ff3'
  },
  {
    id: 'amber',
    name: 'Amber Orange',
    description: 'Warm & energetic',
    hex: '#E99A36',
    darkHex: '#d47f1e',
    softBg: '#fef7ec',
    ringHex: '#f6bd6c'
  }
];

const THEME_MODE_STORAGE_KEY = 'gfp_theme_mode';
const ACCENT_THEME_STORAGE_KEY = 'gfp_accent_theme';

interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  accentTheme: AccentTheme;
  setThemeMode: (mode: ThemeMode) => void;
  toggleLightDark: () => void;
  setAccentTheme: (accent: AccentTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredThemeMode(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_MODE_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage access errors
  }
  return 'light';
}

function readStoredAccentTheme(): AccentTheme {
  try {
    const val = localStorage.getItem(ACCENT_THEME_STORAGE_KEY);
    if (val === 'emerald' || val === 'ocean' || val === 'purple' || val === 'amber') return val;
  } catch {
    // ignore storage access errors
  }
  return 'emerald';
}

export function applyThemeToDocument(resolvedTheme: ResolvedTheme, accentTheme: AccentTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (resolvedTheme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-theme', resolvedTheme);
  root.setAttribute('data-accent', accentTheme);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readStoredThemeMode);
  const [accentTheme, setAccentThemeState] = useState<AccentTheme>(readStoredAccentTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: ResolvedTheme = themeMode === 'system' ? systemTheme : themeMode;

  useEffect(() => {
    applyThemeToDocument(resolvedTheme, accentTheme);
  }, [resolvedTheme, accentTheme]);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage access errors
    }
  };

  const toggleLightDark = () => {
    const next: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  };

  const setAccentTheme = (accent: AccentTheme) => {
    setAccentThemeState(accent);
    try {
      localStorage.setItem(ACCENT_THEME_STORAGE_KEY, accent);
    } catch {
      // ignore storage access errors
    }
  };

  const value = useMemo(
    () => ({
      themeMode,
      resolvedTheme,
      accentTheme,
      setThemeMode,
      toggleLightDark,
      setAccentTheme
    }),
    [themeMode, resolvedTheme, accentTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
