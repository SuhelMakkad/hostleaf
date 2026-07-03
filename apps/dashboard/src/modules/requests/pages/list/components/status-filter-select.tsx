'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import type { AccessRequestStatus } from '@/server/db/schema';
import { ALL_STATUSES, useRequestFilters } from '../hooks/use-request-filters';

// Kept in sync with ACCESS_REQUEST_STATUSES in the schema. Duplicated here
// rather than imported so the client bundle doesn't pull in the db schema.
const STATUSES: AccessRequestStatus[] = ['pending', 'approved', 'rejected'];

const LABELS: Record<string, string> = {
  [ALL_STATUSES]: 'All statuses',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

/** Narrows the requests list by lifecycle status. Defaults to pending. */
export function StatusFilterSelect({ className }: { className?: string }) {
  const { status, setStatus } = useRequestFilters();

  return (
    <Select value={status} onValueChange={(v) => setStatus(v as string)}>
      <SelectTrigger className={className ?? 'w-40'} aria-label="Filter by status">
        <SelectValue>{(value) => LABELS[value as string] ?? 'All statuses'}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_STATUSES}>{LABELS[ALL_STATUSES]}</SelectItem>
        {STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {LABELS[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
