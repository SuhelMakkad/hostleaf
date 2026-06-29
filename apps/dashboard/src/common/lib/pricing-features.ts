// Customer-facing pricing copy, derived from the same PLAN_LIMITS the gate
// enforces so the marketing table can never claim a limit the server doesn't
// grant. Client-safe (no server imports).
import { formatBytes, formatCount, PLAN_LIMITS, type PlanSlug } from '@/lib/plan-limits';

export type PaidPlan = Exclude<PlanSlug, 'free'>;

/**
 * Display prices, in whole dollars. These are MARKETING COPY ONLY — the amount
 * actually charged is whatever the Stripe price (STRIPE_PRICE_*) is set to.
 * Keep these in sync with the prices you configure in the Stripe dashboard.
 */
export const PLAN_PRICING: Record<PaidPlan, { monthly: number; annual: number }> = {
  standard: { monthly: 6, annual: 60 },
  pro: { monthly: 12, annual: 120 },
};

export const PLAN_TAGLINE: Record<PlanSlug, string> = {
  free: 'Get started hosting static sites.',
  standard: 'For makers shipping more sites.',
  pro: 'For power users and teams.',
};

const visibilityFeature = (l: (typeof PLAN_LIMITS)[PlanSlug]): string => {
  if (l.allowSharedVisibility) return 'Public, private & shared sites';
  if (l.allowPrivateVisibility) return 'Public & private sites';
  return 'Public sites only';
};

const subdomainFeature = (l: (typeof PLAN_LIMITS)[PlanSlug]): string => {
  if (l.canRenameSubdomain) return 'Custom subdomain, rename anytime';
  if (l.canChooseSubdomain) return 'Custom subdomain at create';
  return 'Auto-generated URL';
};

/** The headline feature bullets for a plan, derived from its limits. */
export const planFeatures = (plan: PlanSlug): string[] => {
  const l = PLAN_LIMITS[plan];
  return [
    `${formatCount(l.projects)} projects`,
    `${formatBytes(l.maxFileSizeBytes)} max file size`,
    `${formatBytes(l.totalStorageBytes)} total storage`,
    visibilityFeature(l),
    subdomainFeature(l),
  ];
};
