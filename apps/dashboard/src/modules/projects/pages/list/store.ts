// `@tanstack/react-store` re-exports the core (`export * from '@tanstack/store'`),
// so we pull `Store` from it too rather than declaring a second direct dep.
import { Store, useSelector } from '@tanstack/react-store';

export const VIEW_MODES = ['grid', 'list'] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

const STORAGE_KEY = 'projects:view-mode';
const DEFAULT_VIEW_MODE: ViewMode = 'grid';

const isViewMode = (value: unknown): value is ViewMode => VIEW_MODES.includes(value as ViewMode);

/**
 * Module-level singleton so the chosen view is shared everywhere it's read
 * (a global TanStack store rather than per-component state). It starts at the
 * default so the server and first client render agree; the persisted choice is
 * loaded via `hydrateViewMode` after mount to avoid a hydration mismatch.
 */
export const viewModeStore = new Store<ViewMode>(DEFAULT_VIEW_MODE);

/** Read the persisted view mode from localStorage into the store. Call once on mount. */
export function hydrateViewMode(): void {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isViewMode(stored)) viewModeStore.setState(() => stored);
  } catch {
    // Ignore storage errors (private mode, quota, etc.)
  }
}

/** Update the active view mode and persist the choice. */
export function setViewMode(mode: ViewMode): void {
  viewModeStore.setState(() => mode);
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors (private mode, quota, etc.)
  }
}

export const useViewModeStore = () => useSelector(viewModeStore);
