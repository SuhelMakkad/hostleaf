'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@workspace/ui/components/empty';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { Inbox } from 'lucide-react';
import { useTRPC } from '@/components/providers/trpc';
import { ProjectFilterSelect } from './components/project-filter-select';
import { RequestRow } from './components/request-row';
import { StatusFilterSelect } from './components/status-filter-select';
import { useRequestFilters } from './hooks/use-request-filters';

/**
 * Access requests inbox: people who asked to view a shared site. The owner
 * approves (grants the share) or rejects here. Filter by project and status
 * (defaults to pending); the email CTA deep-links with `?project=<id>`.
 */
export function RequestsListPage() {
  const trpc = useTRPC();
  const { projectId, statusFilter, isFiltered } = useRequestFilters();

  const { data: requests, isLoading } = useQuery(
    trpc.project.listAccessRequests.queryOptions({ projectId, status: statusFilter })
  );
  const hasRequests = (requests?.length ?? 0) > 0;

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <header>
        <h1 className="text-xl font-semibold">Access requests</h1>
        <p className="text-sm text-muted-foreground">
          People asking to view your shared sites. Approve to grant access, or reject.
        </p>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <ProjectFilterSelect />
        <StatusFilterSelect />
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : !hasRequests ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>{isFiltered ? 'No matching requests' : 'No access requests'}</EmptyTitle>
              <EmptyDescription>
                {isFiltered
                  ? 'Try a different project or status filter.'
                  : 'When someone requests access to one of your shared sites, it shows up here.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y rounded-lg border">
            {requests?.map((request) => (
              <RequestRow key={`${request.projectId}:${request.email}`} request={request} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
