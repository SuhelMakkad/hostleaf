'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@workspace/ui/components/avatar';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@workspace/ui/components/sidebar';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';
import { initials } from '@/utils/initials';
import { isActivePath } from '@/utils/nav-active';

/**
 * Signed-in user card pinned to the sidebar footer. Links to the profile page;
 * collapses to just the avatar when the sidebar is in icon mode.
 */
export function SidebarUser() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const trpc = useTRPC();
  const { data: user, isPending } = useQuery(trpc.auth.me.queryOptions());

  if (isPending) {
    return (
      <div className="flex items-center gap-2 p-2">
        <Skeleton className="size-8 shrink-0 rounded-full" />
        <div className="flex flex-col gap-1 group-data-[collapsible=icon]:hidden">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
    );
  }
  if (!user) {
    return null;
  }


  const { name, email } = user;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          render={<Link href={routes.profile} />}
          isActive={isActivePath(pathname, [routes.profile])}
          tooltip={name || email}
          onClick={() => setOpenMobile(false)}
        >
          <Avatar className="size-8">
            <AvatarImage src={user.profilePictureUrl ?? undefined} />
            <AvatarFallback className="text-xs">{initials(name || email)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            {name && <span className="truncate text-sm font-medium">{name}</span>}
            <span className="truncate text-xs text-muted-foreground">{email}</span>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
