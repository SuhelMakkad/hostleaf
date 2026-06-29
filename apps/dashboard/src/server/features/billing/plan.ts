import 'server-only';
import { eq } from 'drizzle-orm';
import { isPlanSlug, PLAN_LIMITS, type PlanLimits, type PlanSlug } from '@/lib/plan-limits';
import { db } from '@/server/db';
import { subscriptions } from '@/server/db/schema';

export type ResolvedPlan = { plan: PlanSlug; limits: PlanLimits };

const FREE: ResolvedPlan = { plan: 'free', limits: PLAN_LIMITS.free };

/**
 * Resolve a user's effective plan + limits from their email. Returns Free when
 * the user has no subscription row, an unrecognized slug, or on any error
 * (defensive — a billing-table hiccup must never block the dashboard).
 *
 * `subscriptions.planSlug` is the source of truth: the webhook only sets it to a
 * paid slug while the subscription is active/trialing and reverts it to `free`
 * on cancellation, so we don't re-check status here.
 */
export const resolvePlanForEmail = async (email: string): Promise<ResolvedPlan> => {
  try {
    const row = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.email, email.trim().toLowerCase()),
      columns: { planSlug: true },
    });
    if (!row || !isPlanSlug(row.planSlug)) return FREE;
    return { plan: row.planSlug, limits: PLAN_LIMITS[row.planSlug] };
  } catch (err) {
    console.error('[billing] resolvePlanForEmail failed; defaulting to free', err);
    return FREE;
  }
};
