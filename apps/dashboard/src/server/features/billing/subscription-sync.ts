import 'server-only';
import type Stripe from 'stripe';
import type { PlanSlug } from '@/lib/plan-limits';
import { db } from '@/server/db';
import { subscriptions } from '@/server/db/schema';
import { PRICE_TO_PLAN } from './catalog';
import { stripe } from './stripe';

// Stripe statuses that grant the paid tier. Anything else (canceled, unpaid,
// past_due, incomplete, …) reverts the user to Free.
const PAID_STATUSES: ReadonlySet<Stripe.Subscription.Status> = new Set([
  'active',
  'trialing',
]);

/** Resolve the billing email from subscription, falling back to the customer. */
const resolveEmail = async (subscription: Stripe.Subscription): Promise<string | null> => {
  const fromSub = subscription.metadata?.email;
  if (fromSub) return fromSub.trim().toLowerCase();

  const customerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;
  const customer = await stripe().customers.retrieve(customerId);
  if (customer.deleted) return null;
  const email = customer.metadata?.email ?? customer.email;
  return email ? email.trim().toLowerCase() : null;
};

// `current_period_end` moved from the subscription to the subscription item in
// recent Stripe API versions — read it from the item, falling back to the
// subscription for older shapes.
const periodEndOf = (subscription: Stripe.Subscription): Date | null => {
  const item = subscription.items.data[0] as { current_period_end?: number } | undefined;
  const ts =
    item?.current_period_end ??
    (subscription as unknown as { current_period_end?: number }).current_period_end;
  return typeof ts === 'number' ? new Date(ts * 1000) : null;
};

/**
 * Mirror a Stripe subscription into the `subscriptions` table. Maps the active
 * price → plan slug (Free when the status isn't paid or the price is unknown),
 * and upserts the row keyed by the resolved email. Idempotent: safe to call for
 * any of the create/update/delete subscription events (and on checkout
 * completion), and tolerant of out-of-order webhook delivery since it always
 * reflects the subscription's current state.
 */
export const syncSubscriptionToEmail = async (
  subscription: Stripe.Subscription
): Promise<void> => {
  const email = await resolveEmail(subscription);
  if (!email) {
    console.error('[billing] could not resolve email for subscription', subscription.id);
    return;
  }

  const priceId = subscription.items.data[0]?.price.id ?? null;
  const isPaid = PAID_STATUSES.has(subscription.status);
  const planSlug: PlanSlug = (isPaid && priceId && PRICE_TO_PLAN.get(priceId)) || 'free';

  const customerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;

  const values = {
    email,
    stripeCustomerId: customerId,
    planSlug,
    subscriptionStatus: subscription.status,
    stripeSubscriptionId: subscription.id,
    stripePriceId: priceId,
    currentPeriodEnd: periodEndOf(subscription),
    updatedAt: new Date(),
  };

  await db
    .insert(subscriptions)
    .values(values)
    .onConflictDoUpdate({ target: subscriptions.email, set: values });
};
