'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { normalizeSubdomain, subdomainErrorMessage, validateSubdomain } from '@/utils/subdomain';

export type SubdomainStatus =
  | { state: 'idle' } // empty input — a random URL will be generated
  | { state: 'invalid'; message: string } // fails format/reserved rules
  | { state: 'checking' } // valid; availability lookup in flight
  | { state: 'available' } // valid and free (or unchanged from current)
  | { state: 'taken'; message: string }; // valid but already in use

const DEBOUNCE_MS = 350;

/**
 * Resolve the live status of a candidate subdomain for the create/rename forms:
 * instant local validation, then a debounced availability lookup. Pass
 * `currentSubdomain` on the rename form so the project's existing label reads as
 * available rather than "taken" by itself.
 */
export function useSubdomainStatus(
  raw: string,
  opts?: { currentSubdomain?: string }
): SubdomainStatus {
  const trpc = useTRPC();
  const value = normalizeSubdomain(raw);
  const current = opts?.currentSubdomain ? normalizeSubdomain(opts.currentSubdomain) : undefined;

  // Debounce the value that drives the network lookup.
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [value]);

  const localError = value === '' ? null : validateSubdomain(value);
  const unchanged = current !== undefined && value === current;
  // Only hit the server for a valid, changed, settled value.
  const enabled = value !== '' && localError === null && !unchanged && debounced === value;

  const { data, isFetching } = useQuery({
    ...trpc.project.checkSubdomain.queryOptions({ subdomain: value }),
    enabled,
  });

  if (value === '') return { state: 'idle' };
  if (localError) return { state: 'invalid', message: subdomainErrorMessage(localError) };
  if (unchanged) return { state: 'available' };
  if (!enabled || isFetching || !data) return { state: 'checking' };
  if (data.available) return { state: 'available' };
  return { state: 'taken', message: data.reason ?? 'That subdomain is already taken.' };
}
