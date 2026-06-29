import { TRPCClientError } from '@trpc/client';

const NETWORK_FALLBACK = "Couldn't reach the server. Check your connection and try again.";

const looksLikeNetworkError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  if (error.name === 'TypeError' && /fetch/i.test(error.message)) return true;
  return /network|offline|failed to fetch/i.test(error.message);
};

/**
 * Returns a message safe to show to end users. Server-thrown TRPCErrors arrive
 * here already sanitized by the errorFormatter in src/server/trpc/init.ts, so
 * for those we trust shape.message. For network-layer failures we render a
 * friendly default. Anything we can't categorize falls back to the caller's
 * context-specific string.
 */
export const getDisplayErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof TRPCClientError) {
    return error.message || fallback;
  }
  if (looksLikeNetworkError(error)) {
    return NETWORK_FALLBACK;
  }
  return fallback;
};
