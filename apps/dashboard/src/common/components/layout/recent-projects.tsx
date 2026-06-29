'use client';

import { useQuery } from '@tanstack/react-query';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  useSidebar,
} from '@workspace/ui/components/sidebar';
import { Globe } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTRPC } from '@/components/providers/trpc';
import { RECENT_PROJECTS_LIMIT, routes } from '@/constants/routes';

/**
 * Sidebar group listing the most recently created projects (capped at
 * RECENT_PROJECTS_LIMIT). `project.list` is already ordered newest-first.
 */
export function RecentProjects() {
  const trpc = useTRPC();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const { data, isLoading } = useQuery(trpc.project.list.queryOptions({}));

  const recent = data?.items.slice(0, RECENT_PROJECTS_LIMIT) ?? [];

  // Nothing to show yet (and not loading) — hide the group entirely.
  if (!isLoading && recent.length === 0) return null;

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Recent projects</SidebarGroupLabel>
      <SidebarMenu>
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <SidebarMenuItem key={i}>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
            ))
          : recent.map((project) => {
              const href = routes.project(project.id);
              return (
                <SidebarMenuItem key={project.id}>
                  <SidebarMenuButton
                    render={<Link href={href} />}
                    isActive={pathname === href}
                    tooltip={project.name}
                    onClick={() => setOpenMobile(false)}
                  >
                    {project.emoji ? (
                      <span
                        aria-hidden
                        className="grid size-4 items-center justify-center text-base leading-none"
                      >
                        {project.emoji}
                      </span>
                    ) : (
                      <Globe />
                    )}
                    <span className="truncate">{project.name}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
