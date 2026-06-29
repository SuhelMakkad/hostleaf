'use client';

import { parseAsInteger, useQueryState } from 'nuqs';
import { useCallback, useMemo } from 'react';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_PAGE_SIZES = [10, 20, 25] as const;

export type DataTablePagination = {
  pageIndex: number;
  pageSize: number;
};

export interface UseQueryPaginationConfig {
  defaultPage?: number;
  defaultPageSize?: number;
  pageSizes?: readonly number[];
}

/**
 * Shared pagination query-state hook. Reads/writes the `page` and `page-size` URL
 * query params and adapts them to the `{ pageIndex, pageSize }` shape the ui-kit
 * DataTable expects.
 *
 * Pages whose page-size options differ from the default pass a config (e.g. rewards
 * campaigns use `{ defaultPageSize: 20, pageSizes: [10, 20, 50] }`). The SAME config
 * must be passed everywhere on a page (table + PerPageSelect) — colocate it in a
 * page-local wrapper to avoid drift.
 *
 * Note: `page`/`page-size` are shared keys, so two independent paginated lists on one
 * page would collide. Not supported today by design.
 */
export const useQueryPagination = (config: UseQueryPaginationConfig = {}) => {
  const {
    defaultPage = DEFAULT_PAGE,
    defaultPageSize = DEFAULT_PAGE_SIZE,
    pageSizes = DEFAULT_PAGE_SIZES,
  } = config;

  const [page, setPage] = useQueryState('page', parseAsInteger.withDefault(defaultPage));
  const [pageSize, setPageSize] = useQueryState(
    'page-size',
    parseAsInteger.withDefault(defaultPageSize)
  );

  const pagination: DataTablePagination = useMemo(
    () => ({
      pageIndex: Math.max(0, page - 1),
      pageSize,
    }),
    [page, pageSize]
  );

  const onPaginationChange = useCallback(
    (updater: DataTablePagination | ((old: DataTablePagination) => DataTablePagination)) => {
      const next = typeof updater === 'function' ? updater(pagination) : updater;
      setPage(next.pageIndex + 1);
      setPageSize(next.pageSize);
    },
    [pagination, setPage, setPageSize]
  );

  const resetPage = useCallback(() => setPage(defaultPage), [setPage, defaultPage]);

  return {
    page,
    pageSize,
    setPage,
    setPageSize,
    resetPage,
    pagination,
    onPaginationChange,
    pageSizes,
  };
};
