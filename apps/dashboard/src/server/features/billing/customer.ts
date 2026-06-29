import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db';
import { subscriptions } from '@/server/db/schema';
import { stripe } from './stripe';

/**
 * Find or create the Stripe Customer for a user, returning its id. The customer
 * id is persisted on the user's `subscriptions` row (created lazily here on
 * first checkout) so subsequent checkouts/portal sessions reuse it, and the
 * webhook can resolve the row from the customer alone.
 *
 * `email` must be the lowercased WorkOS email (the billing identity). The email
 * is also stamped into the Stripe customer's metadata so a webhook that only
 * carries a customer id can still recover the owner.
 */
export const getOrCreateStripeCustomer = async (
  email: string,
  workosUserId: string
): Promise<string> => {
  const key = email.trim().toLowerCase();

  const existing = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.email, key),
    columns: { stripeCustomerId: true },
  });
  if (existing?.stripeCustomerId) return existing.stripeCustomerId;

  const customer = await stripe().customers.create({
    email: key,
    metadata: { email: key, workosUserId },
  });

  // Upsert: a row may already exist (e.g. created by a webhook race) without a
  // customer id — fill it in; otherwise create it.
  await db
    .insert(subscriptions)
    .values({ email: key, workosUserId, stripeCustomerId: customer.id })
    .onConflictDoUpdate({
      target: subscriptions.email,
      set: { stripeCustomerId: customer.id, workosUserId, updatedAt: new Date() },
    });

  return customer.id;
};
