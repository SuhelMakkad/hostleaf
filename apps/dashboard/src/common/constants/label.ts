/**
 * Fixed palette a label's `color` is drawn from. Stored as the bare token (e.g.
 * `blue`) and mapped to Tailwind classes at render time — keeping the class
 * strings literal here so the JIT compiler can see and emit them.
 */
export const LABEL_COLORS = [
  'slate',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
] as const;

export type LabelColor = (typeof LABEL_COLORS)[number];

export const DEFAULT_LABEL_COLOR: LabelColor = 'slate';

export const isLabelColor = (value: string): value is LabelColor =>
  (LABEL_COLORS as readonly string[]).includes(value);

/**
 * `badge` tints a label chip; `swatch` is the solid dot shown in the color
 * picker. Full class strings (no interpolation) so Tailwind keeps them.
 */
export const LABEL_COLOR_CLASSES: Record<LabelColor, { badge: string; swatch: string }> = {
  slate: {
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
    swatch: 'bg-slate-500',
  },
  red: {
    badge: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
    swatch: 'bg-red-500',
  },
  orange: {
    badge: 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
    swatch: 'bg-orange-500',
  },
  amber: {
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    swatch: 'bg-amber-500',
  },
  green: {
    badge: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300',
    swatch: 'bg-green-500',
  },
  teal: {
    badge: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
    swatch: 'bg-teal-500',
  },
  blue: {
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
    swatch: 'bg-blue-500',
  },
  violet: {
    badge: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
    swatch: 'bg-violet-500',
  },
  pink: {
    badge: 'bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300',
    swatch: 'bg-pink-500',
  },
};
