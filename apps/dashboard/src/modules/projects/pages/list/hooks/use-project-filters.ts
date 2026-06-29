'use client';

import { useQuery } from '@tanstack/react-query';
import { useQuerySearch } from '@/hooks/query/use-search';
import { useTRPC } from '@/components/providers/trpc';
import { ALL_LABELS, useLabelFilter } from './use-label-filter';

/**
 * Owns the projects-list URL state (search `q` + `label` filter via nuqs) and
 * fetches the filtered project list. Keeping it here lets the page component
 * stay presentational.
 */
export function useProjectListQuery() {
  const trpc = useTRPC();
  const { search, debouncedSearch } = useQuerySearch();
  const { label } = useLabelFilter();

  const query = useQuery(
    trpc.project.list.queryOptions({
      search: debouncedSearch || undefined,
      label: label !== ALL_LABELS ? label : undefined,
    })
  );

  const projects = query.data?.items ?? [];
  const isFiltered = !!debouncedSearch || label !== ALL_LABELS;

  return {
    ...query,
    search,
    debouncedSearch,
    label,
    projects,
    hasResults: projects.length > 0,
    isFiltered,
  };
}
