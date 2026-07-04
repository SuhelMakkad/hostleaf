'use client';

import { useQuery } from '@tanstack/react-query';
import { Inbox } from 'lucide-react';
import { SidebarNavLink } from '@/components/layout/sidebar-nav-link';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';

const activePatterns = [routes.requests, `${routes.requests}/*`];

/**
 * Sidebar link to the access-requests inbox, shown only once something's
 * actually waiting on the owner — an empty inbox link is just noise. Hidden
 * while the check is pending, same conservative default as the upgrade CTA.
 */
export function SidebarAccessRequestsItem() {
  const trpc = useTRPC();
  const { data: pendingRequests, isPending } = useQuery(
    trpc.project.listAccessRequests.queryOptions({ status: 'pending' })
  );

  if (isPending || (pendingRequests?.length ?? 0) === 0) return null;

  return (
    <SidebarNavLink
      href={routes.requests}
      label="Access Requests"
      icon={Inbox}
      activePatterns={activePatterns}
    />
  );
}
