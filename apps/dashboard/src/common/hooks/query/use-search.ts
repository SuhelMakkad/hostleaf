'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { useDebounceValue } from 'usehooks-ts';

const DEFAULT_DEBOUNCE_MS = 500;

/**
 * Shared search query-state hook. Reads/writes the `q` URL query param and exposes a
 * debounced copy of it for data fetching.
 *
 * - `search` updates synchronously — bind it to the input so typing stays responsive
 *   (and so external resets like a "clear filters" button reflect immediately).
 * - `debouncedSearch` lags by `debounceMs` — pass it as the API/query argument so we
 *   don't fire a request on every keystroke.
 */
export const useQuerySearch = (debounceMs: number = DEFAULT_DEBOUNCE_MS) => {
  const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''));
  const [debouncedSearch] = useDebounceValue(search, debounceMs);

  return { search, setSearch, debouncedSearch };
};
