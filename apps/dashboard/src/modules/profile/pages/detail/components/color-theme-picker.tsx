'use client';

import { Check } from 'lucide-react';
import { COLOR_THEMES, useColorTheme, type ColorTheme } from '@/components/providers/color-theme';
import { cn } from '@/utils/cn';

// Representative `--primary` swatch per palette, mirroring
// src/common/styles/themes/*.css.
const PALETTES: { theme: ColorTheme; label: string; swatch: string }[] = [
  { theme: 'default', label: 'Default', swatch: 'oklch(0.491 0.27 292.581)' },
  { theme: 'blue', label: 'Blue', swatch: 'oklch(0.488 0.243 264.376)' },
  { theme: 'amber', label: 'Amber', swatch: 'oklch(0.555 0.163 48.998)' },
  { theme: 'mono', label: 'Mono', swatch: 'oklch(0.205 0 0)' },
  { theme: 'rose', label: 'Rose', swatch: 'oklch(0.514 0.222 16.935)' },
];

/**
 * Palette (color theme) picker — independent of the light/dark mode toggle.
 * Writes through {@link useColorTheme}, which persists the choice and toggles
 * the matching root class.
 */
export function ColorThemePicker() {
  const { colorTheme, setColorTheme } = useColorTheme();

  // Guard against a palette landing in COLOR_THEMES without a swatch entry here.
  const known = new Set(PALETTES.map((p) => p.theme));
  const palettes = COLOR_THEMES.every((t) => known.has(t))
    ? PALETTES
    : PALETTES.filter((p) => COLOR_THEMES.includes(p.theme));

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className="grid grid-cols-2 gap-2 sm:grid-cols-3"
    >
      {palettes.map(({ theme, label, swatch }) => {
        const selected = theme === colorTheme;
        return (
          <button
            key={theme}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setColorTheme(theme)}
            className={cn(
              'flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
              selected ? 'border-ring ring-2 ring-ring/30' : 'border-input'
            )}
          >
            <span
              className="size-4 shrink-0 rounded-full ring-1 ring-border"
              style={{ backgroundColor: swatch }}
            />
            <span className="flex-1 text-left">{label}</span>
            {selected && <Check className="size-4 shrink-0 text-muted-foreground" />}
          </button>
        );
      })}
    </div>
  );
}
