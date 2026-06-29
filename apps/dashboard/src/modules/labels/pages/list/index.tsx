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
import { Tags } from 'lucide-react';
import { useTRPC } from '@/components/providers/trpc';
import { LabelBadge } from '@/modules/labels/components/label-badge';
import { DeleteLabelDialog } from './components/delete-label-dialog';
import { NewLabelDialog } from './components/new-label-dialog';

type LabelRow = {
  id: string;
  name: string;
  color: string;
  projectCount: number;
};

function LabelListItem({ label }: { label: LabelRow }) {
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3">
      <LabelBadge label={label} />
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground tabular-nums">
          {label.projectCount} {label.projectCount === 1 ? 'project' : 'projects'}
        </span>
        <DeleteLabelDialog label={label} />
      </div>
    </li>
  );
}

/** Labels overview: create labels and see how many projects use each. */
export function LabelsListPage() {
  const trpc = useTRPC();
  const { data: labels, isLoading } = useQuery(trpc.label.list.queryOptions());
  const hasLabels = (labels?.length ?? 0) > 0;

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Labels</h1>
          <p className="text-sm text-muted-foreground">Group and filter projects by label.</p>
        </div>
        {hasLabels && <NewLabelDialog />}
      </header>

      <div className="mt-6">
        {isLoading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : !hasLabels ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Tags />
              </EmptyMedia>
              <EmptyTitle>No labels yet</EmptyTitle>
              <EmptyDescription>
                Create a label, then assign it to projects to group and filter them.
              </EmptyDescription>
            </EmptyHeader>
            <NewLabelDialog />
          </Empty>
        ) : (
          <ul className="divide-y rounded-lg border">
            {labels?.map((label) => (
              <LabelListItem key={label.id} label={label} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
