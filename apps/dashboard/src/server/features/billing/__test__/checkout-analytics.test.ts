import { describe, expect, it } from 'vitest';
import { rememberCheckout, takeCheckout } from '@/modules/billing/pages/detail/checkout-return';
import { checkoutAnalytics } from '../checkout-analytics';

const entry = { slug: 'standard', cadence: 'annual', priceId: 'price_1' } as const;
const session = {
  id: 'cs_test_abc',
  customer: 'cus_expected',
  mode: 'subscription',
  status: 'complete',
  payment_status: 'paid',
  currency: 'usd',
  amount_total: 5040,
  total_details: { amount_tax: 240 },
} as const;

describe('Checkout attribution', () => {
  it('consumes the pending reference once without exposing it in the URL', () => {
    rememberCheckout(session.id);
    expect(location.href).not.toContain(session.id);
    expect(takeCheckout()).toBe(session.id);
    expect(takeCheckout()).toBeNull();
  });

  it('rejects mismatched, incomplete, unpaid and unknown purchases', () => {
    const customer = session.customer;
    expect(checkoutAnalytics(session, 'another_customer', entry)).toBeNull();
    expect(checkoutAnalytics({ ...session, status: 'open' }, customer, entry)).toBeNull();
    expect(checkoutAnalytics({ ...session, payment_status: 'unpaid' }, customer, entry)).toBeNull();
    expect(checkoutAnalytics({ ...session, mode: 'payment' }, customer, entry)).toBeNull();
    expect(checkoutAnalytics(session, customer, undefined)).toBeNull();
  });

  it('uses Stripe totals net of tax and returns a stable reference without Stripe identifiers', () => {
    const receipt = checkoutAnalytics(session, session.customer, entry);
    expect(receipt).toEqual({
      transactionId: expect.stringMatching(/^[0-9a-f]{64}$/),
      plan: 'standard',
      cadence: 'annual',
      currency: 'USD',
      value: 48,
    });
    expect(checkoutAnalytics(session, session.customer, entry)).toEqual(receipt);
    expect(checkoutAnalytics({ ...session, currency: 'jpy' }, session.customer, entry)?.value).toBe(
      4800
    );
    expect(
      checkoutAnalytics(
        { ...session, payment_status: 'no_payment_required' },
        session.customer,
        entry
      )?.value
    ).toBeNull();
  });
});
