'use client';

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@workspace/ui/components/sidebar';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { usePlan } from '@/hooks/use-plan';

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
          className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
        >
          <Sparkles />
          <span>Upgrade plan</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
