// `@tanstack/react-store` re-exports the core, so `Store` comes from it too
// (matches src/modules/projects/pages/list/store.ts).
import { Store, useSelector } from '@tanstack/react-store';
import type { FeatureGateCause } from '@/lib/feature-gate';

export type UpgradeDialogState = {
  open: boolean;
  /** The gate that triggered it (drives the headline), or null when opened
   * directly (e.g. an "Upgrade" CTA with no specific gate). */
  cause: FeatureGateCause | null;
  /** A user-safe message to show (the gate error message, or a default). */
  message: string | null;
};

const CLOSED: UpgradeDialogState = { open: false, cause: null, message: null };

/**
 * Module-level singleton driving the global UpgradeGateDialog. Opened from two
 * places: the query client's mutation error handler when a request fails with a
 * FEATURE_GATE cause, and any "Upgrade" CTA that wants to surface the dialog
 * directly. A single dialog regardless of which limit tripped.
 */
export const upgradeDialogStore = new Store<UpgradeDialogState>(CLOSED);

export const openUpgradeDialog = (input: {
  cause?: FeatureGateCause | null;
  message?: string | null;
}): void =>
  upgradeDialogStore.setState(() => ({
    open: true,
    cause: input.cause ?? null,
    message: input.message ?? null,
  }));

export const closeUpgradeDialog = (): void =>
  upgradeDialogStore.setState((s) => ({ ...s, open: false }));

export const useUpgradeDialog = () => useSelector(upgradeDialogStore, (s) => s);
