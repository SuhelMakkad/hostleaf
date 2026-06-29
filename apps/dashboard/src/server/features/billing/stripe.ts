import 'server-only';
import Stripe from 'stripe';
import { env } from '@/utils/env';

// Lazily-constructed Stripe client (mirrors the lazy s3() singleton in
// lib/storage.ts) so the SDK isn't built at import time and environments without
// billing configured still boot. Callers that actually need Stripe go through
// `stripe()`, which throws a clear error when the secret key is unset.
let client: Stripe | null = null;

/** Whether billing is configured in this environment. */
export const isBillingEnabled = (): boolean => Boolean(env.STRIPE_SECRET_KEY);

export const stripe = (): Stripe => {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error('Stripe is not configured (STRIPE_SECRET_KEY is unset).');
  }
  return (client ??= new Stripe(env.STRIPE_SECRET_KEY, { typescript: true }));
};
