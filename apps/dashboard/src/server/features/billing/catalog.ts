import 'server-only';
import type { PlanSlug } from '@/lib/plan-limits';
import { env } from '@/utils/env';

/**
 * Static billing catalog: the price ids (from env) for each paid tier and
 * cadence. This is the source of truth that maps a Stripe `price_…` id back to a
 * plan slug — used by both checkout (slug+cadence → price) and the webhook
 * (price → slug). No runtime Stripe API call is needed to price plans, so the
 * pricing UI renders instantly and the webhook resolution is a pure lookup.
 *
 * A cadence with an unset env var is simply absent from the catalog (billing is
 * optional); the checkout procedure rejects a request for a missing price.
 */
export type BillingCadence = 'monthly' | 'annual';

export type CatalogEntry = {
  slug: Exclude<PlanSlug, 'free'>;
  cadence: BillingCadence;
  priceId: string;
};

const maybe = (
  slug: CatalogEntry['slug'],
  cadence: BillingCadence,
  priceId: string | undefined
): CatalogEntry | null => (priceId ? { slug, cadence, priceId } : null);

export const BILLING_CATALOG: CatalogEntry[] = [
  maybe('standard', 'monthly', env.STRIPE_PRICE_STANDARD_MONTHLY),
  maybe('standard', 'annual', env.STRIPE_PRICE_STANDARD_ANNUAL),
  maybe('pro', 'monthly', env.STRIPE_PRICE_PRO_MONTHLY),
  maybe('pro', 'annual', env.STRIPE_PRICE_PRO_ANNUAL),
].filter((e): e is CatalogEntry => e !== null);

/** Reverse lookup: Stripe price id → plan slug. Used by the webhook sync. */
export const PRICE_TO_PLAN: Map<string, PlanSlug> = new Map(
  BILLING_CATALOG.map((e) => [e.priceId, e.slug])
);

/** Find a catalog entry by plan + cadence, or undefined if not configured. */
export const findPrice = (
  slug: CatalogEntry['slug'],
  cadence: BillingCadence
): CatalogEntry | undefined =>
  BILLING_CATALOG.find((e) => e.slug === slug && e.cadence === cadence);
