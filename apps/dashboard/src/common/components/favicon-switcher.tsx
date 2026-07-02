'use client';

import { useEffect } from 'react';
import { useColorTheme, type ColorTheme } from './providers/color-theme';

const FAVICON_MAP: Record<ColorTheme, string> = {
  default: '/favicon/index.ico',
  blue: '/favicon/blue.ico',
  amber: '/favicon/orange.ico',
  mono: '/favicon/mono.ico',
  rose: '/favicon/pink.ico',
};

export const FaviconSwitcher = () => {
  const { colorTheme } = useColorTheme();

  useEffect(() => {
    document.querySelectorAll('link[rel="icon"]').forEach((el) => el.remove());
    const link = document.createElement('link');
    link.rel = 'icon';
    link.href = FAVICON_MAP[colorTheme];
    document.head.appendChild(link);
  }, [colorTheme]);

  return null;
};
