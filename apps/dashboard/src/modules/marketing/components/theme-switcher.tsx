'use client';

import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { COLOR_THEMES, useColorTheme } from '@/components/providers/color-theme';
import { cn } from '@/utils/cn';

const MODES = [
  { value: 'light', Icon: SunIcon, label: 'Light' },
  { value: 'dark', Icon: MoonIcon, label: 'Dark' },
  { value: 'system', Icon: MonitorIcon, label: 'System' },
] as const;

// One swatch per color theme. The class is just the dot preview; selecting it
// flips the root palette via useColorTheme.
const SWATCHES: Record<(typeof COLOR_THEMES)[number], string> = {
  default: 'bg-violet-500',
  blue: 'bg-blue-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  mono: 'bg-zinc-900 dark:bg-zinc-100',
};

export const ThemeSwitcher = () => {
  const { theme, setTheme } = useTheme();
  const { colorTheme, setColorTheme } = useColorTheme();

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-1">
        {MODES.map(({ value, Icon, label }) => {
          const active = theme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={active}
              aria-label={label}
              className={cn(
                'flex size-7 items-center justify-center rounded-md border transition-colors',
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:border-primary/40'
              )}
            >
              <Icon className="size-3.5" />
            </button>
          );
        })}
      </div>
      <div className="flex gap-1.5">
        {COLOR_THEMES.map((id) => {
          const active = colorTheme === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setColorTheme(id)}
              aria-pressed={active}
              aria-label={id}
              className={cn(
                'size-6 rounded-full border-2 transition-transform',
                active ? 'scale-110 border-foreground' : 'border-transparent hover:scale-105',
                SWATCHES[id]
              )}
            />
          );
        })}
      </div>
    </div>
  );
};
