import { TRPCError } from '@trpc/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { PlanSlug } from '@/lib/plan-limits';
import { db } from '@/server/db';
import { subscriptions } from '@/server/db/schema';
import { BILLING_CATALOG, findPrice } from '@/server/features/billing/catalog';
import { getOrCreateStripeCustomer } from '@/server/features/billing/customer';
import { isBillingEnabled, stripe } from '@/server/features/billing/stripe';
import { getOwnerUsage } from '@/server/features/projects';
import { env } from '@/utils/env';
import { createTRPCRouter, userProcedure } from '../init';

const cadenceSchema = z.enum(['monthly', 'annual']);
const paidPlanSchema = z.enum(['standard', 'pro']);

export const billingRouter = createTRPCRouter({
  // Current plan + the (slug, cadence) options configured for purchase. Drives
  // the billing page; never throws (returns Free for users without a row).
  getSubscription: userProcedure.query(async ({ ctx }) => {
    const row = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.email, ctx.user.email.trim().toLowerCase()),
      columns: {
        subscriptionStatus: true,
        currentPeriodEnd: true,
        stripeCustomerId: true,
      },
    });
    return {
      plan: ctx.plan as PlanSlug,
      status: row?.subscriptionStatus ?? null,
      currentPeriodEnd: row?.currentPeriodEnd ?? null,
      hasCustomer: Boolean(row?.stripeCustomerId),
      billingEnabled: isBillingEnabled(),
      // The buyable options (those with a configured price id).
      availablePrices: BILLING_CATALOG.map((e) => ({ slug: e.slug, cadence: e.cadence })),
    };
  }),

  // The signed-in user's current consumption (projects owned, bytes stored) for
  // the Usage page. The client pairs these with the plan limits from `usePlan`.
  getUsage: userProcedure.query(({ ctx }) =>
    getOwnerUsage({ id: ctx.userId, email: ctx.user.email })
  ),

  // Create a hosted Checkout Session for a (plan, cadence) and return its URL.
  createCheckoutSession: userProcedure
    .input(z.object({ plan: paidPlanSchema, cadence: cadenceSchema }))
    .mutation(async ({ ctx, input }) => {
      if (!isBillingEnabled()) {
        throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'Billing is not configured.' });
      }
      const entry = findPrice(input.plan, input.cadence);
      if (!entry) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That plan is not available.' });
      }

      const email = ctx.user.email.trim().toLowerCase();
      const customerId = await getOrCreateStripeCustomer(email, ctx.userId);

      const session = await stripe().checkout.sessions.create({
        mode: 'subscription',
        customer: customerId,
        line_items: [{ price: entry.priceId, quantity: 1 }],
        // Stamp the email on the subscription so the webhook resolves the owner
        // without an extra customer lookup.
        subscription_data: { metadata: { email } },
        allow_promotion_codes: true,
        success_url: `${env.APP_URL}/billing?checkout=success`,
        cancel_url: `${env.APP_URL}/billing?checkout=cancelled`,
      });

      if (!session.url) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Could not start checkout.',
        });
      }
      return { url: session.url };
    }),

  // Create a Stripe Billing Portal session so the user can manage/cancel.
  createPortalSession: userProcedure.mutation(async ({ ctx }) => {
    if (!isBillingEnabled()) {
      throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'Billing is not configured.' });
    }
    const row = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.email, ctx.user.email.trim().toLowerCase()),
      columns: { stripeCustomerId: true },
    });
    if (!row?.stripeCustomerId) {
      throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'No billing account yet.' });
    }
    const session = await stripe().billingPortal.sessions.create({
      customer: row.stripeCustomerId,
      return_url: `${env.APP_URL}/billing`,
    });
    return { url: session.url };
  }),
});
