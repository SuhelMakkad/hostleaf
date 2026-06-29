'use client';

import { useEffect } from 'react';

/**
 * Warn the browser before a hard navigation (tab close / refresh / external
 * link) while there are unsaved edits. The listener is only attached while
 * `dirty` is true, so a clean editor never triggers the prompt.
 *
 * NOTE: the App Router has no `useBlocker`, so this cannot intercept soft
 * client-side navigation (e.g. clicking a sidebar link). In-page navigations we
 * own — switching files and the back link — are guarded explicitly via a
 * confirm dialog in the editor container.
 */
export function useUnsavedGuard(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
}
