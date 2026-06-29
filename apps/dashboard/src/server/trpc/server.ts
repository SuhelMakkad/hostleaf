import { headers } from 'next/headers';
import 'server-only';
import { createCallerFactory, createTRPCContext } from '@/server/trpc/init';
import { appRouter } from '@/server/trpc/route/protected';

const createCaller = createCallerFactory(appRouter);

/**
 * Builds a tRPC caller from the current request's headers. Use in RSC to
 * invoke procedures directly (no HTTP round-trip).
 */
export const getCaller = async () => {
  const ctx = await createTRPCContext({ headers: await headers() });
  return createCaller(ctx);
};
