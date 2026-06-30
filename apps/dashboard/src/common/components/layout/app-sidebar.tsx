'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@workspace/ui/components/sidebar';
import { Plug2, Terminal } from 'lucide-react';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navigationGroups } from '@/components/layout/navigation-config';
import { RecentProjects } from '@/components/layout/recent-projects';
import { SidebarUpgradeCta } from '@/components/layout/sidebar-upgrade-cta';
import { SidebarUser } from '@/components/layout/sidebar-user';
import { useTRPC } from '@/components/providers/trpc';
import { BRAND_NAME } from '@/constants/brand';
import { routes } from '@/constants/routes';
import { isActivePath } from '@/utils/nav-active';

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const trpc = useTRPC();
  const { data: me } = useQuery(trpc.auth.me.queryOptions());
  const isAdmin = me?.isAdmin ?? false;

  // Hide admin-only items from non-admins. Empty groups (e.g. if every item is
  // gated) drop out entirely so we don't render a bare group label.
  const visibleGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.adminOnly || isAdmin),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href={routes.home} />}
              tooltip={BRAND_NAME}
              onClick={() => setOpenMobile(false)}
            >
              <div className="grid size-9 place-content-center rounded-md bg-primary/75 shadow">
                <Terminal className="size-5 text-white" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-sm font-semibold">{BRAND_NAME}</span>
                <span className="text-xs text-foreground/70">Share Demos & POCs </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {visibleGroups.map((group) => (
          <SidebarGroup key={group.id}>
            <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={isActivePath(pathname, item.activePatterns)}
                      tooltip={item.label}
                      onClick={() => setOpenMobile(false)}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        <RecentProjects />
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href={routes.mcp} />}
              isActive={isActivePath(pathname, [routes.mcp])}
              tooltip="MCP server"
              onClick={() => setOpenMobile(false)}
            >
              <Plug2 />
              <span>MCP server</span>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarUpgradeCta />
        </SidebarMenu>
        <SidebarUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
