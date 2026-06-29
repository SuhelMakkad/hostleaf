import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/server/auth';

// Better Auth owns /api/auth/* (sign-in, sign-up, sign-out, session, …),
// alongside the existing /api/trpc/[trpc] route.
export const { GET, POST } = toNextJsHandler(auth);
