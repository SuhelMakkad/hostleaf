'use client';

import { Sparkles } from 'lucide-react';
import { usePlan } from '@/hooks/use-plan';
import { SidebarNavLink } from '@/components/layout/sidebar-nav-link';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';

/**
 * Upsell shown in the sidebar footer to Free users only. Hidden for paid plans
 * and while the plan is still loading (defaults conservatively to no CTA rather
 * than flashing one for a paid user). Collapses to a single sparkle icon with a
 * tooltip in the icon-rail state, like every other sidebar item.
 */
export function SidebarUpgradeCta() {
  const { plan, isPending } = usePlan();

  if (isPending || plan !== 'free') return null;

  return (
    <SidebarNavLink
      href={routes.billing}
      label="Upgrade plan"
      onClick={() => track('upgrade_clicked', { placement: 'sidebar' })}
      icon={Sparkles}
      tooltip="Upgrade your plan"
    />
  );
}
