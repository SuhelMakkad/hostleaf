'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTRPC } from '@/components/providers/trpc';
import { trackAccessRequestApproved, trackAccessRequestRejected } from '@/lib/analytics';
import type { AccessRequestStatus } from '@/server/db/schema';
import type { AccessRequestWithProject } from '@/server/features/projects';
import { formatRelativeTime } from '@/utils/format';

const STATUS_VARIANT: Record<AccessRequestStatus, 'secondary' | 'default' | 'destructive'> = {
  pending: 'secondary',
  approved: 'default',
  rejected: 'destructive',
};

const STATUS_LABEL: Record<AccessRequestStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function RequestRow({ request }: { request: AccessRequestWithProject }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  // Both actions change what the (status-filtered) list should show, so refetch.
  const invalidate = () =>
    queryClient.invalidateQueries(trpc.project.listAccessRequests.queryFilter());

  // Approve = grant the share; the feature layer flips the request to approved.
  const approve = useMutation(
    trpc.project.addShare.mutationOptions({
      onSuccess: async () => {
        toast.success(`Approved ${request.email}`);
        trackAccessRequestApproved(request.projectId);
        await invalidate();
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const reject = useMutation(
    trpc.project.rejectAccessRequest.mutationOptions({
      onSuccess: async () => {
        toast.success(`Rejected ${request.email}`);
        trackAccessRequestRejected(request.projectId);
        await invalidate();
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const busy = approve.isPending || reject.isPending;

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2 text-sm">
          <span className="truncate font-mono text-xs">{request.email}</span>
          <Badge variant={STATUS_VARIANT[request.status]}>{STATUS_LABEL[request.status]}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          <span aria-hidden>{request.project.emoji ?? '📄'}</span> {request.project.name} ·{' '}
          {request.status === 'pending' ? 'requested' : STATUS_LABEL[request.status].toLowerCase()}{' '}
          {formatRelativeTime(request.updatedAt)}
        </p>
      </div>

      {request.status === 'pending' && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => reject.mutate({ id: request.projectId, email: request.email })}
          >
            <X className="size-3.5" />
            Reject
          </Button>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => approve.mutate({ id: request.projectId, email: request.email })}
          >
            <Check className="size-3.5" />
            Approve
          </Button>
        </div>
      )}
    </li>
  );
}
