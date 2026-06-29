import { createTRPCRouter, publicProcedure } from '../init';

export const authRouter = createTRPCRouter({
  /**
   * Current signed-in user, or `null` when there's no valid session. Public so
   * the client `AuthGuard` can call it to decide whether to render the
   * dashboard or redirect to /login. Returns a trimmed DTO — never the whole
   * user row.
   */
  me: publicProcedure.query(({ ctx }) => {
    if (!ctx.user) return null;
    const role = (ctx.user as { role?: string | null }).role ?? null;
    return {
      id: ctx.user.id,
      name: ctx.user.name,
      email: ctx.user.email,
      role,
      isAdmin: role === 'admin',
    };
  }),
});
