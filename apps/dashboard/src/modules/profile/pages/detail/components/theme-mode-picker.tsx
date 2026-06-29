'use client';

import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { cn } from '@/utils/cn';

const MODES: { value: string; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

/**
 * Light/dark/system mode picker — independent of the color palette. Wraps
 * next-themes; a mounted guard avoids a hydration mismatch since the active
 * mode isn't known until the client reads the stored preference.
 */
export function ThemeModePicker() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {MODES.map((m) => (
          <Skeleton key={m.value} className="h-9 rounded-md" />
        ))}
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label="Mode" className="grid grid-cols-3 gap-2">
      {MODES.map(({ value, label, icon: Icon }) => {
        const selected = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setTheme(value)}
            className={cn(
              'flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
              selected ? 'border-ring ring-2 ring-ring/30' : 'border-input'
            )}
          >
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 text-left">{label}</span>
            {selected && <Check className="size-4 shrink-0 text-muted-foreground" />}
          </button>
        );
      })}
    </div>
  );
}
