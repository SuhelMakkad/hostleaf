import { Button } from '@workspace/ui/components/button';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { PLAN_LABELS, PLAN_SLUGS, type PlanSlug } from '@/lib/plan-limits';
import { PLAN_PRICING, PLAN_TAGLINE, planFeatures } from '@/lib/pricing-features';
import { cn } from '@/utils/cn';

const priceLabel = (plan: PlanSlug): string =>
  plan === 'free' ? 'Free' : `$${PLAN_PRICING[plan].monthly}`;

export const PricingSection = () => {
  return (
    <section id="pricing" className="sized-container py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-primary text-xs font-medium tracking-widest uppercase">Pricing</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance">
          Start free. Upgrade when your team outgrows it.
        </h2>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {PLAN_SLUGS.map((plan) => {
          const featured = plan === 'standard';
          return (
            <div
              key={plan}
              className={cn(
                'flex flex-col rounded-2xl border p-6',
                featured ? 'border-primary ring-primary/20 ring-2' : 'border-border'
              )}
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold">{PLAN_LABELS[plan]}</h3>
                {featured && (
                  <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[0.65rem] font-medium">
                    Popular
                  </span>
                )}
              </div>
              <p className="text-muted-foreground mt-1 text-xs">{PLAN_TAGLINE[plan]}</p>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-semibold tracking-tight">{priceLabel(plan)}</span>
                {plan !== 'free' && <span className="text-muted-foreground text-xs">/mo</span>}
              </div>

              <ul className="mt-6 flex flex-1 flex-col gap-2.5">
                {planFeatures(plan).map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-xs">
                    <Check className="text-primary mt-0.5 size-3.5 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <Button
                className="mt-6 h-10"
                variant={featured ? 'default' : 'outline'}
                render={<Link href={routes.signup} />}
              >
                {plan === 'free' ? 'Get started' : `Choose ${PLAN_LABELS[plan]}`}
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
