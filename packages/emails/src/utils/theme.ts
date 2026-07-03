import type { TailwindConfig } from 'react-email';

export const PRODUCT_NAME = 'Hostleaf';

// Brand violet matches the dashboard's default color theme primary,
// oklch(0.543 0.284 303.751) from packages/ui/src/styles/themes/violet.css.
export const emailTheme: TailwindConfig = {
  theme: {
    extend: {
      colors: {
        brand: '#9600f1',
        ink: '#0a0e14',
        muted: '#64748b',
        line: '#e2e8f0',
        surface: '#f8fafc',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
};
