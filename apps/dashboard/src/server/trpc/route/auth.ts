import { ADMIN_PERMISSION } from '@/server/auth';
import { createTRPCRouter, publicProcedure } from '../init';

export const authRouter = createTRPCRouter({
  /**
   * Current signed-in user, or `null` when there's no valid session. Public so
   * the client `AuthGuard` (and the sidebar/profile) can call it to decide
   * whether to render the dashboard or redirect to /login. Returns a trimmed DTO
   * — never the whole WorkOS user object. `isAdmin` reflects the WorkOS `admin`
   * permission on the session.
   */
  me: publicProcedure.query(({ ctx }) => {
    if (!ctx.user) return null;
    return {
      id: ctx.user.id,
      name: ctx.user.name,
      email: ctx.user.email,
      profilePictureUrl: ctx.user.profilePictureUrl,
      createdAt: ctx.user.createdAt,
      isAdmin: ctx.permissions.includes(ADMIN_PERMISSION),
    };
  }),
});
