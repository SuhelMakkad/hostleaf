'use client';

import { ChangeEvent, ComponentProps } from 'react';
import { useQueryPagination } from '@/hooks/query/use-pagination';
import { useQuerySearch } from '@/hooks/query/use-search';
import { cn } from '@/utils/cn';
import { SearchInput } from '@workspace/ui/components/input';

type SearchBarProps = ComponentProps<typeof SearchInput>;

/**
 * Shared search bar wired to the `q` query param. Updates the param synchronously (the
 * input stays bound to URL state, so external resets like "Clear filter" or browser
 * back/forward reflect immediately) and resets pagination to page 1 on every change —
 * the behavior every list page relied on. Debouncing for data fetching lives in
 * `useQuerySearch` (`debouncedSearch`), not here.
 */
export const SearchQueryBar = ({
  placeholder = 'Search...',
  className,
  onChange,
  ...props
}: SearchBarProps) => {
  const { search, setSearch } = useQuerySearch();
  const { resetPage } = useQueryPagination();

  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value || '');
    resetPage();
    onChange?.(e);
  };

  return (
    <SearchInput
      {...props}
      value={search ?? ''}
      onChange={handleSearchChange}
      placeholder={placeholder}
      className={cn('w-full max-w-md', className)}
    />
  );
};
