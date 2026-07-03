'use client';

import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@workspace/ui/components/tabs';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useTRPC } from '@/components/providers/trpc';
import { FeedbackCard } from './components/feedback-card';

const feedbackStatus = ['open', 'resolved', 'all'] as const;
type FeedbackFilter = (typeof feedbackStatus)[number];

/** Admin feedback page: triage popover submissions — filter and resolve/reopen. */
export function AdminFeedbackPage() {
  const trpc = useTRPC();
  const [filter, setFilter] = useQueryState(
    'status',
    parseAsStringLiteral(feedbackStatus).withDefault('open')
  );
  const { data: items, isLoading } = useQuery(trpc.admin.listFeedback.queryOptions({ filter }));

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={filter} onValueChange={(v) => setFilter(v as FeedbackFilter)}>
        <TabsList>
          <TabsTrigger value="open">Open</TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : !items || items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {filter === 'open' ? 'No open feedback.' : 'No feedback yet.'}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <FeedbackCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
