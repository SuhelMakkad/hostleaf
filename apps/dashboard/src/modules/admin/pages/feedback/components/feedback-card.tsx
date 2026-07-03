'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import { Card, CardContent } from '@workspace/ui/components/card';
import { toast } from 'sonner';
import { useTRPC } from '@/components/providers/trpc';
import type { Feedback } from '@/server/db/schema';

const TYPE_BADGE_VARIANT = {
  bug: 'destructive',
  idea: 'default',
  other: 'secondary',
} as const;

/** One feedback item: type badge, submitter, message, and resolve/reopen action. */
export function FeedbackCard({ item }: { item: Feedback }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const invalidate = () => queryClient.invalidateQueries(trpc.admin.listFeedback.queryFilter());

  const resolve = useMutation(
    trpc.admin.resolveFeedback.mutationOptions({
      onSuccess: async () => {
        await invalidate();
        toast.success('Feedback resolved.');
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const unresolve = useMutation(
    trpc.admin.unresolveFeedback.mutationOptions({
      onSuccess: async () => {
        await invalidate();
        toast.success('Feedback reopened.');
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const resolved = item.resolvedAt !== null;
  const busy = resolve.isPending || unresolve.isPending;

  return (
    <Card>
      <CardContent className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={TYPE_BADGE_VARIANT[item.type]} className="capitalize">
            {item.type}
          </Badge>
          {resolved && <Badge variant="outline">Resolved</Badge>}
          <span className="text-sm font-medium">{item.owner}</span>
          <span className="text-xs text-muted-foreground">
            {new Date(item.createdAt).toLocaleString()}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            disabled={busy}
            onClick={() =>
              resolved ? unresolve.mutate({ id: item.id }) : resolve.mutate({ id: item.id })
            }
          >
            {resolved ? 'Reopen' : 'Resolve'}
          </Button>
        </div>
        <p className="text-sm whitespace-pre-wrap">{item.message}</p>
      </CardContent>
    </Card>
  );
}
