import { beforeEach, describe, expect, it, vi } from 'vitest';
import { billingRouter } from '../billing';

const { findFirst, retrieve } = vi.hoisted(() => ({ findFirst: vi.fn(), retrieve: vi.fn() }));
vi.mock('@/utils/env', () => ({ env: {} }));
vi.mock('@/server/auth', () => ({ ADMIN_PERMISSION: 'admin' }));
vi.mock('@/server/db', () => ({ db: { query: { subscriptions: { findFirst } } } }));
vi.mock('@/server/features/billing/plan', () => ({
  resolvePlanForEmail: () => ({ plan: 'free' }),
}));
vi.mock('@/server/features/billing/customer', () => ({ getOrCreateStripeCustomer: vi.fn() }));
vi.mock('@/server/features/projects', () => ({ getOwnerUsage: vi.fn() }));
vi.mock('@/server/features/billing/catalog', () => ({
  BILLING_CATALOG: [{ slug: 'pro', cadence: 'monthly', priceId: 'price_known' }],
}));
vi.mock('@/server/features/billing/stripe', () => ({
  isBillingEnabled: () => true,
  stripe: () => ({ checkout: { sessions: { retrieve } } }),
}));

const caller = billingRouter.createCaller({
  userId: 'user',
  user: {
    id: 'user',
    email: 'test@example.com',
    name: null,
    profilePictureUrl: null,
    createdAt: '',
  },
  headers: new Headers(),
  permissions: [],
});
const input = { sessionId: 'cs_test_private' };
const item = { price: { id: 'price_known' }, quantity: 1 };
const session = {
  id: input.sessionId,
  customer: 'cus_owner',
  status: 'complete',
  payment_status: 'paid',
  mode: 'subscription',
  amount_total: 2200,
  total_details: { amount_tax: 200 },
  currency: 'usd',
  line_items: { data: [item], has_more: false },
};

beforeEach(() => {
  vi.resetAllMocks();
  findFirst.mockResolvedValue({ stripeCustomerId: session.customer });
});

describe('verifyCheckout', () => {
  it('retrieves the configured price server-side and exposes only reporting fields', async () => {
    retrieve.mockResolvedValue(session);
    await expect(caller.verifyCheckout(input)).resolves.toEqual({
      transactionId: expect.stringMatching(/^[a-f0-9]{64}$/),
      plan: 'pro',
      cadence: 'monthly',
      value: 20,
      currency: 'USD',
    });
    expect(retrieve).toHaveBeenCalledWith(input.sessionId, { expand: ['line_items'] });
  });

  it('skips Stripe for invalid input or an account without a customer', async () => {
    await expect(caller.verifyCheckout({ sessionId: 'unknown' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
    findFirst.mockResolvedValue(null);
    await expect(caller.verifyCheckout(input)).resolves.toBeNull();
    expect(retrieve).not.toHaveBeenCalled();
  });

  it.each([
    { customer: 'cus_other' },
    { payment_status: 'unpaid' },
    { line_items: { data: [{ ...item, price: { id: 'price_unknown' } }] } },
    { line_items: { data: [item, item] } },
    { line_items: { data: [item], has_more: true } },
    { line_items: { data: [{ ...item, quantity: 2 }] } },
  ])('rejects an unattributable session (%#)', async (overrides) => {
    retrieve.mockResolvedValue({ ...session, ...overrides });
    await expect(caller.verifyCheckout(input)).resolves.toBeNull();
  });
});
