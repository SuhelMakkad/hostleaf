import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { BillingPage } from '..';
import { rememberCheckout } from '../checkout-return';

const { verify, completed, track, replace, search } = vi.hoisted(() => ({
  verify: vi.fn(),
  completed: vi.fn(),
  track: vi.fn(),
  replace: vi.fn(),
  search: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => search,
}));
vi.mock('@/lib/analytics', () => ({ trackCheckoutCompleted: completed, track }));
vi.mock('@/components/providers/trpc', () => ({
  useTRPC: () => ({
    billing: {
      getSubscription: {
        queryOptions: () => ({
          queryKey: ['subscription'],
          enabled: false,
          queryFn: async () => null,
        }),
        queryFilter: () => ({ queryKey: ['subscription'] }),
      },
      createCheckoutSession: { mutationOptions: () => ({}) },
      createPortalSession: { mutationOptions: () => ({}) },
      verifyCheckout: { mutationOptions: (opts: object) => ({ ...opts, mutationFn: verify }) },
    },
  }),
}));

function visit(status: string) {
  search.set('checkout', status);
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <BillingPage />
      </QueryClientProvider>
    </StrictMode>
  );
}

afterEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe('Stripe return page', () => {
  it('ignores the success URL without a pending session', () => {
    visit('success');
    expect(replace).toHaveBeenCalledWith('/billing');
    expect(verify).not.toHaveBeenCalled();
    expect(completed).not.toHaveBeenCalled();
  });

  it('counts only a confirmed return once across Strict Mode and refresh', async () => {
    const receipt = {
      plan: 'standard',
      cadence: 'annual',
      currency: 'USD',
      value: 60,
      transactionId: 'opaque',
    };
    verify.mockResolvedValueOnce(receipt);
    rememberCheckout('cs_test_private');
    visit('success');
    await waitFor(() => expect(completed).toHaveBeenCalledWith(receipt));
    visit('success');
    expect(verify).toHaveBeenCalledTimes(1);
    expect(completed).toHaveBeenCalledTimes(1);
  });

  it('does not report an unverified checkout', async () => {
    verify.mockResolvedValueOnce(null);
    rememberCheckout('cs_test_private');
    visit('success');
    await waitFor(() => expect(verify).toHaveBeenCalledTimes(1));
    expect(completed).not.toHaveBeenCalled();
  });

  it('records a cancellation only for a pending attempt', () => {
    rememberCheckout('cs_test_private');
    visit('cancelled');
    visit('cancelled');
    expect(track.mock.calls).toEqual([['checkout_cancelled']]);
    expect(verify).not.toHaveBeenCalled();
  });
});
