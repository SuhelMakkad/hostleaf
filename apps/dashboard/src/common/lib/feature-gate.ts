// Client-safe shape of a billing gate failure. The server gate
// (src/server/features/billing/gate.ts) throws a TRPCError carrying this as its
// `cause`; the tRPC errorFormatter copies it onto the error `data` so the client
// can recognise a gate error and open the upgrade dialog. Kept free of any
// server-only imports so it is safe in the browser bundle.
import type { PlanSlug } from '@/lib/plan-limits';

export type FeatureKey =
  | 'projects'
  | 'max_file_size'
  | 'total_storage'
  | 'visibility'
  | 'subdomain';

export type FeatureGateCause = {
  kind: 'FEATURE_GATE';
  feature: FeatureKey;
  current: number | string;
  limit: number | string | null;
  minimumPlan: PlanSlug;
};

/** Narrow an unknown value (a TRPCError cause, or `error.data.featureGate`) to a
 * gate cause, or null when it isn't one. */
export const featureGateCauseOf = (value: unknown): FeatureGateCause | null =>
  typeof value === 'object' &&
  value !== null &&
  (value as { kind?: unknown }).kind === 'FEATURE_GATE'
    ? (value as FeatureGateCause)
    : null;
