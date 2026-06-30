'use client';

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@workspace/ui/components/sidebar';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePlan } from '@/hooks/use-plan';
import { routes } from '@/constants/routes';

/**
 * Upsell shown in the sidebar footer to Free users only. Hidden for paid plans
 * and while the plan is still loading (defaults conservatively to no CTA rather
 * than flashing one for a paid user). Collapses to a single sparkle icon with a
 * tooltip in the icon-rail state, like every other sidebar item.
 */
export function SidebarUpgradeCta() {
  const { plan, isPending } = usePlan();
  const { setOpenMobile } = useSidebar();

  if (isPending || plan !== 'free') return null;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          render={<Link href={routes.billing} />}
          tooltip="Upgrade your plan"
          onClick={() => setOpenMobile(false)}
        >
          <Sparkles />
          <span>Upgrade plan</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
