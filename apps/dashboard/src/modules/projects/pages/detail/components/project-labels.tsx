'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@workspace/ui/components/button';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/components/popover';
import { Check, Tag } from 'lucide-react';
import Link from 'next/link';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { LabelBadge } from '@/modules/labels/components/label-badge';
import type { Label } from '@/server/db/schema';
import { cn } from '@/utils/cn';

/**
 * Current labels for a project plus a popover to toggle assignments. Each toggle
 * fires assign/unassign and invalidates the project + label queries so the
 * badges, the projects list, and the label counts all stay in sync.
 */
export function ProjectLabels({
  projectId,
  labels: assigned,
}: {
  projectId: string;
  labels: Label[];
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data: allLabels } = useQuery(trpc.label.list.queryOptions());

  const assignedIds = new Set(assigned.map((l) => l.id));

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries(trpc.project.byId.queryFilter({ id: projectId })),
      queryClient.invalidateQueries(trpc.project.list.queryFilter()),
      queryClient.invalidateQueries(trpc.label.list.queryFilter()),
    ]);

  const assign = useMutation(
    trpc.label.assign.mutationOptions({
      onSuccess: () => {
        track('label_assigned');
        return invalidate();
      },
    })
  );
  const unassign = useMutation(
    trpc.label.unassign.mutationOptions({
      onSuccess: () => {
        track('label_unassigned');
        return invalidate();
      },
    })
  );
  const pending = assign.isPending || unassign.isPending;

  const toggle = (labelId: string) => {
    if (assignedIds.has(labelId)) unassign.mutate({ projectId, labelId });
    else assign.mutate({ projectId, labelId });
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {assigned.map((label) => (
        <LabelBadge key={label.id} label={label} />
      ))}

      <Popover>
        <PopoverTrigger
          render={
            <Button variant="outline" size="sm" className="h-6 gap-1 px-2 text-xs">
              <Tag className="size-3" />
              {assigned.length === 0 ? 'Add label' : 'Edit'}
            </Button>
          }
        />
        <PopoverContent align="start" className="w-auto gap-1 p-1">
          {allLabels && allLabels.length > 0 ? (
            allLabels.map((label) => {
              const isOn = assignedIds.has(label.id);
              return (
                <button
                  key={label.id}
                  type="button"
                  disabled={pending}
                  onClick={() => toggle(label.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left',
                    'hover:bg-muted disabled:opacity-50'
                  )}
                >
                  <LabelBadge label={label} />
                  <Check className={cn('size-3.5 shrink-0', isOn ? 'opacity-100' : 'opacity-0')} />
                </button>
              );
            })
          ) : (
            <p className="px-2 py-3 text-center text-muted-foreground">
              No labels yet.{' '}
              <Link href={routes.labels} className="underline">
                Create one
              </Link>
              .
            </p>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
