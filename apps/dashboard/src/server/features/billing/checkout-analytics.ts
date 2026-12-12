import { createHash } from 'node:crypto';
import type Stripe from 'stripe';
import type { CatalogEntry } from './catalog';

// Stripe charge amounts are in minor units. ISK and UGX still use two digits.
// https://docs.stripe.com/currencies#zero-decimal
const zeroDecimal = new Set([
  'bif',
  'clp',
  'djf',
  'gnf',
  'jpy',
  'kmf',
  'krw',
  'mga',
  'pyg',
  'rwf',
  'vnd',
  'vuv',
  'xaf',
  'xof',
  'xpf',
]);

type Session = Pick<
  Stripe.Checkout.Session,
  'id' | 'customer' | 'mode' | 'status' | 'payment_status' | 'currency' | 'amount_total'
> & { total_details: { amount_tax: number } | null };

/** Only return the fields GA needs. The Stripe webhook still owns entitlement changes. */
export function checkoutAnalytics(
  session: Session,
  customerId: string,
  entry: CatalogEntry | undefined
) {
  if (
    !entry ||
    session.customer !== customerId ||
    session.mode !== 'subscription' ||
    session.status !== 'complete' ||
    (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required')
  )
    return null;

  const { amount_total: total, currency, total_details: details } = session;
  const value =
    session.payment_status === 'paid' && total && currency
      ? (total - (details?.amount_tax ?? 0)) / (zeroDecimal.has(currency) ? 1 : 100)
      : null;
  return {
    plan: entry.slug,
    cadence: entry.cadence,
    transactionId: createHash('sha256').update(session.id).digest('hex'),
    currency: currency?.toUpperCase() ?? null,
    value,
  };
}
