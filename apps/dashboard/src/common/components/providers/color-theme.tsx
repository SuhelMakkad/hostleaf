'use client';

import * as React from 'react';

export const COLOR_THEMES = ['default', 'blue', 'amber', 'mono', 'rose'] as const;
export type ColorTheme = (typeof COLOR_THEMES)[number];

const STORAGE_KEY = 'color-theme';
// Palette applied when the user hasn't chosen one yet. 'default' is the bare
// :root palette every other theme maps to a root class.
export const DEFAULT_COLOR_THEME: ColorTheme = 'default';
const THEME_CLASSES = COLOR_THEMES.filter(
  (t): t is Exclude<ColorTheme, 'default'> => t !== 'default'
);

type ColorThemeContextValue = {
  colorTheme: ColorTheme;
  setColorTheme: (theme: ColorTheme) => void;
};

const ColorThemeContext = React.createContext<ColorThemeContextValue | null>(null);

// Falls back to DEFAULT_COLOR_THEME when nothing is stored, so new visitors get
// the violet palette without a flash of the bare default.
const initScript = `(function(){try{var k='${STORAGE_KEY}';var t=localStorage.getItem(k)||'${DEFAULT_COLOR_THEME}';var c=${JSON.stringify(
  THEME_CLASSES
)};if(t&&c.indexOf(t)!==-1){document.documentElement.classList.add(t);}}catch(e){}})();`;

export const ColorThemeScript = () => (
  <script
    // Runs before hydration to avoid a flash of the default palette.
    dangerouslySetInnerHTML={{ __html: initScript }}
  />
);

const readInitialColorTheme = (): ColorTheme => {
  if (typeof document === 'undefined') return DEFAULT_COLOR_THEME;
  const match = THEME_CLASSES.find((cls) => document.documentElement.classList.contains(cls));
  // No class on the root means the user explicitly chose the bare 'default'
  // palette — the init script applies DEFAULT_COLOR_THEME for unset visitors.
  return match ?? 'default';
};

export const ColorThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [colorTheme, setColorThemeState] = React.useState<ColorTheme>(DEFAULT_COLOR_THEME);

  React.useEffect(() => {
    setColorThemeState(readInitialColorTheme());
  }, []);

  const setColorTheme = React.useCallback((next: ColorTheme) => {
    const root = document.documentElement;
    THEME_CLASSES.forEach((cls) => root.classList.remove(cls));
    if (next !== 'default') {
      root.classList.add(next);
    }
    try {
      // Always persist — including 'default' — so an explicit choice of the
      // bare palette isn't re-overridden by DEFAULT_COLOR_THEME on next load.
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors (private mode, quota, etc.)
    }
    setColorThemeState(next);
  }, []);

  const value = React.useMemo(() => ({ colorTheme, setColorTheme }), [colorTheme, setColorTheme]);

  return <ColorThemeContext.Provider value={value}>{children}</ColorThemeContext.Provider>;
};

export const useColorTheme = () => {
  const ctx = React.useContext(ColorThemeContext);
  if (!ctx) {
    throw new Error('useColorTheme must be used within a ColorThemeProvider');
  }
  return ctx;
};
