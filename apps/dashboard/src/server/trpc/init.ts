import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { ADMIN_PERMISSION, getSession } from '@/server/auth';

/**
 * Per-request tRPC context. `user`/`userId` and `permissions` are resolved from
 * the WorkOS sealed-session cookie (user is null and permissions empty when
 * signed out, which makes `userProcedure`/`adminProcedure` reject). `headers` are
 * forwarded so procedures can read them.
 */
export const createTRPCContext = async (opts: { headers: Headers }) => {
  const session = await getSession();
  const user = session?.user ?? null;
  return {
    user,
    userId: user?.id ?? null,
    permissions: session?.permissions ?? [],
    headers: opts.headers,
  };
};

const SAFE_INTERNAL_ERROR_MESSAGE = 'An unexpected error occurred. Please try again.';

const t = initTRPC.context<Awaited<ReturnType<typeof createTRPCContext>>>().create({
  transformer: superjson,
  // Redact INTERNAL_SERVER_ERROR messages — those are thrown non-TRPCError
  // exceptions (e.g. raw Drizzle errors carrying SQL text). The original is
  // logged server-side so engineers retain debuggability.
  errorFormatter({ shape, error }) {
    const shouldRedact = error.code === 'INTERNAL_SERVER_ERROR';
    if (shouldRedact) {
      console.error('[trpc] internal error', error);
    }
    return {
      ...shape,
      message: shouldRedact ? SAFE_INTERNAL_ERROR_MESSAGE : shape.message,
    };
  },
});

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;
export const baseProcedure = t.procedure;

/** Unauthenticated procedure — never throws on missing auth. */
export const publicProcedure = baseProcedure;

/**
 * Authenticated procedure — rejects when there is no signed-in employee.
 * Narrows `ctx.userId` to a non-null string for downstream procedures.
 */
export const userProcedure = baseProcedure.use(async (opts) => {
  const { ctx } = opts;
  if (!ctx.userId || !ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
  return opts.next({ ctx: { ...ctx, userId: ctx.userId, user: ctx.user } });
});

/**
 * Admin-only procedure — rejects with FORBIDDEN unless the signed-in user holds
 * the WorkOS `admin` permission (granted via their org membership role). We check
 * the permission, not the role slug, per WorkOS RBAC guidance. Backs the usage
 * dashboard's `admin.*` queries so platform-wide data is never exposed to regular
 * users.
 */
export const adminProcedure = userProcedure.use(async (opts) => {
  const { ctx } = opts;
  if (!ctx.permissions.includes(ADMIN_PERMISSION)) {
    throw new TRPCError({ code: 'FORBIDDEN' });
  }
  return opts.next({ ctx });
});
