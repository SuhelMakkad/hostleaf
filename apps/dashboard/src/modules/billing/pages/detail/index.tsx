'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTRPC } from '@/components/providers/trpc';
import { track, trackCheckoutCompleted, trackCheckoutStarted } from '@/lib/analytics';
import { PLAN_LABELS, PLAN_SLUGS, type PlanSlug } from '@/lib/plan-limits';
import { PLAN_PRICING, PLAN_TAGLINE, planFeatures, type PaidPlan } from '@/lib/pricing-features';
import { cn } from '@/utils/cn';
import { rememberCheckout, takeCheckout } from './checkout-return';

type Cadence = 'monthly' | 'annual';

const isPaidPlan = (slug: PlanSlug): slug is PaidPlan => slug !== 'free';

export function BillingPage() {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const [cadence, setCadence] = useState<Cadence>('monthly');

  const { data, isPending } = useQuery(trpc.billing.getSubscription.queryOptions());

  const { mutate: verifyCheckout } = useMutation(
    trpc.billing.verifyCheckout.mutationOptions({
      meta: { silent: true },
      onSuccess: (receipt) => {
        if (!receipt) return;
        trackCheckoutCompleted(receipt);
        toast.success('Subscription updated. Welcome aboard!');
      },
      onSettled: () => queryClient.invalidateQueries(trpc.billing.getSubscription.queryFilter()),
    })
  );

  const handled = useRef(false);
  const status = searchParams.get('checkout');
  useEffect(() => {
    if (!status) {
      handled.current = false;
      return;
    }
    if (handled.current || (status !== 'success' && status !== 'cancelled')) return;
    handled.current = true;
    const sessionId = takeCheckout();
    if (status === 'success') {
      if (sessionId) verifyCheckout({ sessionId });
      else void queryClient.invalidateQueries(trpc.billing.getSubscription.queryFilter());
    } else if (sessionId) {
      toast('Checkout cancelled.');
      track('checkout_cancelled');
    }
    router.replace('/billing');
  }, [status, router, queryClient, trpc, verifyCheckout]);

  const checkout = useMutation(
    trpc.billing.createCheckoutSession.mutationOptions({
      onError: (_error, { plan, cadence }) => track('checkout_failed', { plan, cadence }),
      onSuccess: ({ url, sessionId }, variables) => {
        rememberCheckout(sessionId);
        trackCheckoutStarted(variables.plan, variables.cadence);
        window.location.assign(url);
      },
    })
  );
  const portal = useMutation(
    trpc.billing.createPortalSession.mutationOptions({
      onSuccess: ({ url }) => {
        track('billing_portal_opened');
        window.location.assign(url);
      },
    })
  );

  if (isPending || !data) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const currentPlan = data.plan;
  const onPaidPlan = isPaidPlan(currentPlan);
  const redirecting = checkout.isPending || portal.isPending;

  const priceConfigured = (slug: PaidPlan): boolean =>
    data.availablePrices.some((p) => p.slug === slug && p.cadence === cadence);

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Billing</h1>
          <p className="text-sm text-muted-foreground">
            You&rsquo;re on the <span className="font-medium">{PLAN_LABELS[currentPlan]}</span>{' '}
            plan.
            {data.currentPeriodEnd && onPaidPlan
              ? ` Renews ${new Date(data.currentPeriodEnd).toLocaleDateString()}.`
              : ''}
          </p>
        </div>
        {onPaidPlan && data.hasCustomer && (
          <Button
            variant="outline"
            onClick={() => portal.mutate()}
            disabled={redirecting || !data.billingEnabled}
          >
            {portal.isPending ? 'Opening…' : 'Manage billing'}
          </Button>
        )}
      </header>

      {!data.billingEnabled && (
        <p className="mb-6 rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          Billing isn’t configured in this environment, so checkout is disabled. Plans below are for
          preview only.
        </p>
      )}

      {/* Monthly / annual toggle */}
      <div className="mb-6 inline-flex items-center gap-1 rounded-lg border border-border p-1">
        {(['monthly', 'annual'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCadence(c)}
            className={cn(
              'rounded-md px-3 py-1 text-sm font-medium transition-colors',
              cadence === c
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {c === 'monthly' ? 'Monthly' : 'Annual'}
            {c === 'annual' && <span className="ml-1 text-xs opacity-80">save ~2 months</span>}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PLAN_SLUGS.map((slug) => {
          const isCurrent = slug === currentPlan;
          const price = slug === 'free' ? 0 : PLAN_PRICING[slug][cadence];
          const cadenceLabel = slug === 'free' ? '' : cadence === 'monthly' ? '/mo' : '/yr';

          return (
            <Card key={slug} className={cn(isCurrent && 'border-accent ring-1 ring-accent/30')}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{PLAN_LABELS[slug]}</CardTitle>
                  {isCurrent && <Badge>Current</Badge>}
                </div>
                <CardDescription>{PLAN_TAGLINE[slug]}</CardDescription>
                <div className="mt-2">
                  <span className="text-2xl font-semibold">${price}</span>
                  <span className="text-sm text-muted-foreground">{cadenceLabel}</span>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <ul className="flex flex-col gap-2 text-sm">
                  {planFeatures(slug).map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-500" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-2">
                  <PlanCta
                    target={slug}
                    currentPlan={currentPlan}
                    cadence={cadence}
                    priceConfigured={slug !== 'free' && priceConfigured(slug)}
                    billingEnabled={data.billingEnabled}
                    redirecting={redirecting}
                    onUpgrade={() => isPaidPlan(slug) && checkout.mutate({ plan: slug, cadence })}
                    onManage={() => portal.mutate()}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function PlanCta({
  target,
  currentPlan,
  priceConfigured,
  billingEnabled,
  redirecting,
  onUpgrade,
  onManage,
}: {
  target: PlanSlug;
  currentPlan: PlanSlug;
  cadence: Cadence;
  priceConfigured: boolean;
  billingEnabled: boolean;
  redirecting: boolean;
  onUpgrade: () => void;
  onManage: () => void;
}) {
  if (target === currentPlan) {
    return (
      <Button variant="outline" className="w-full" disabled>
        Current plan
      </Button>
    );
  }

  const currentIsPaid = currentPlan !== 'free';

  // Downgrading to Free, or switching between paid plans, is handled in the
  // Stripe portal (cancellation / proration) rather than a fresh checkout.
  if (target === 'free' || currentIsPaid) {
    return (
      <Button
        variant="outline"
        className="w-full"
        onClick={onManage}
        disabled={redirecting || !billingEnabled}
      >
        {target === 'free' ? 'Downgrade' : 'Change plan'}
      </Button>
    );
  }

  // Upgrading from Free to a paid plan → checkout.
  return (
    <Button
      className="w-full"
      onClick={onUpgrade}
      disabled={redirecting || !billingEnabled || !priceConfigured}
    >
      {`Upgrade to ${PLAN_LABELS[target]}`}
    </Button>
  );
}
