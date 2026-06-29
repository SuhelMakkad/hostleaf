import type Stripe from 'stripe';
import { isBillingEnabled, stripe } from '@/server/features/billing/stripe';
import { syncSubscriptionToEmail } from '@/server/features/billing/subscription-sync';
import { env } from '@/utils/env';

// Node runtime: we need the raw request body (req.text()) to verify the Stripe
// signature, and the Stripe SDK uses Node crypto.
export const runtime = 'nodejs';

/**
 * Stripe webhook. Verifies the signature against STRIPE_WEBHOOK_SECRET, then
 * mirrors subscription state into the `subscriptions` table. We re-fetch the
 * subscription on each relevant event so the DB always reflects its current
 * state regardless of delivery order/retries (the sync is idempotent).
 */
export async function POST(req: Request) {
  if (!isBillingEnabled() || !env.STRIPE_WEBHOOK_SECRET) {
    return Response.json({ error: 'Billing not configured.' }, { status: 503 });
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return Response.json({ error: 'Missing stripe-signature.' }, { status: 400 });
  }

  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      payload,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error('[stripe webhook] signature verification failed', err);
    return Response.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const subscriptionId =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id;
        if (subscriptionId) {
          const subscription = await stripe().subscriptions.retrieve(subscriptionId);
          await syncSubscriptionToEmail(subscription);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        // Re-fetch fresh rather than trusting the (possibly stale/out-of-order)
        // event payload.
        const subscription = await stripe().subscriptions.retrieve(event.data.object.id);
        await syncSubscriptionToEmail(subscription);
        break;
      }
      default:
        // Ignore unrelated events.
        break;
    }
  } catch (err) {
    console.error('[stripe webhook] handler failed', event.type, err);
    // 500 so Stripe retries — the sync is idempotent.
    return Response.json({ error: 'Webhook handler failed.' }, { status: 500 });
  }

  return Response.json({ received: true });
}
