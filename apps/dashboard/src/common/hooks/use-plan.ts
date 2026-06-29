'use client';

import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '@/components/providers/trpc';
import { PLAN_LIMITS, type PlanLimits, type PlanSlug } from '@/lib/plan-limits';

/**
 * The signed-in user's effective plan + limits, for client-side UX hints (e.g.
 * showing an upgrade CTA on the subdomain field). The server gate is always the
 * authoritative enforcement; these values are only for presentation and default
 * conservatively to Free while loading.
 */
export function usePlan(): { plan: PlanSlug; limits: PlanLimits; isPending: boolean } {
  const trpc = useTRPC();
  const { data, isPending } = useQuery(trpc.billing.getSubscription.queryOptions());
  const plan = data?.plan ?? 'free';
  return { plan, limits: PLAN_LIMITS[plan], isPending };
}
