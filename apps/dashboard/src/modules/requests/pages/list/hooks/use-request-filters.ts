'use client';

import { useQueryState } from 'nuqs';
import type { AccessRequestStatus } from '@/server/db/schema';

// Sentinels for the "no filter" options. Real project values are project ids;
// real status values are the AccessRequestStatus union.
export const ALL_PROJECTS = 'all';
export const ALL_STATUSES = 'all';

// The requests page opens as the owner's inbox — pending first.
const DEFAULT_STATUS = 'pending';

type StatusFilter = AccessRequestStatus | typeof ALL_STATUSES;

/**
 * Owns the requests-page URL state (`project` + `status`) via nuqs. The email
 * CTA deep-links with `?project=<id>`, so both filters live in the URL.
 */
export function useRequestFilters() {
  const [project, setProject] = useQueryState('project', { defaultValue: ALL_PROJECTS });
  const [status, setStatus] = useQueryState('status', { defaultValue: DEFAULT_STATUS });

  return {
    project,
    setProject,
    status: status as StatusFilter,
    setStatus,
    // What to send to the API (sentinels collapse to "no filter").
    projectId: project !== ALL_PROJECTS ? project : undefined,
    statusFilter: status !== ALL_STATUSES ? (status as AccessRequestStatus) : undefined,
    isFiltered: project !== ALL_PROJECTS || status !== DEFAULT_STATUS,
  };
}
