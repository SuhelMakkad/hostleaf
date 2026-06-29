import { z } from 'zod';
import { auth } from '@/server/auth';
import {
  getLabelUsage,
  getOverview,
  getProjectsTimeseries,
  getSignupsTimeseries,
  getStorageUsage,
  getTopOwners,
  getTrafficUsage,
  listAllUsers,
} from '@/server/features/admin';
import { listAllProjects } from '@/server/features/projects';
import { adminProcedure, createTRPCRouter } from '../init';

// Bounded window for the time-series queries so the client can't ask for an
// unbounded scan. Days are clamped to a sane range.
const daysInput = z.object({ days: z.number().int().min(1).max(365).optional() });

/**
 * Admin-only usage metrics for the monitoring dashboard. Every procedure uses
 * `adminProcedure`, so non-admins get FORBIDDEN regardless of the UI gate.
 */
export const adminRouter = createTRPCRouter({
  overview: adminProcedure.query(() => getOverview()),

  projectsTimeseries: adminProcedure
    .input(daysInput.optional())
    .query(({ input }) => getProjectsTimeseries(input?.days)),

  signupsTimeseries: adminProcedure
    .input(daysInput.optional())
    .query(({ input }) => getSignupsTimeseries(input?.days)),

  topOwners: adminProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).optional() }).optional())
    .query(({ input }) => getTopOwners(input?.limit)),

  labelUsage: adminProcedure.query(() => getLabelUsage()),

  // Every hosted project across all owners — the admin projects table. Mirrors
  // the (owner-scoped) `project.list` shape so the page reuses its rendering.
  listProjects: adminProcedure
    .input(z.object({ search: z.string().optional(), label: z.string().optional() }).optional())
    .query(({ input }) => listAllProjects(input ?? {})),

  storageUsage: adminProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).optional() }).optional())
    .query(({ input }) => getStorageUsage(input?.limit)),

  trafficUsage: adminProcedure
    .input(daysInput.extend({ limit: z.number().int().min(1).max(50).optional() }).optional())
    .query(({ input }) => getTrafficUsage(input?.days, input?.limit)),

  // --- User management --------------------------------------------------------
  // Mutations delegate to the Better Auth admin API so the plugin's invariants
  // hold (e.g. banning revokes the user's sessions, self-ban is rejected). The
  // forwarded headers carry the acting admin's session, which the plugin
  // re-checks — a second guard on top of `adminProcedure`.

  listUsers: adminProcedure.query(() => listAllUsers()),

  setRole: adminProcedure
    .input(z.object({ userId: z.string().min(1), role: z.enum(['admin', 'user']) }))
    .mutation(({ ctx, input }) =>
      auth.api.setRole({
        body: { userId: input.userId, role: input.role },
        headers: ctx.headers,
      })
    ),

  banUser: adminProcedure
    .input(z.object({ userId: z.string().min(1), reason: z.string().max(500).optional() }))
    .mutation(({ ctx, input }) =>
      auth.api.banUser({
        body: { userId: input.userId, banReason: input.reason },
        headers: ctx.headers,
      })
    ),

  unbanUser: adminProcedure
    .input(z.object({ userId: z.string().min(1) }))
    .mutation(({ ctx, input }) =>
      auth.api.unbanUser({ body: { userId: input.userId }, headers: ctx.headers })
    ),

  // `minPasswordLength` mirrors the `emailAndPassword` config in
  // `@/server/auth` so the client gets a clear error before Better Auth would
  // reject the value itself.
  setUserPassword: adminProcedure
    .input(z.object({ userId: z.string().min(1), newPassword: z.string().min(12).max(128) }))
    .mutation(({ ctx, input }) =>
      auth.api.setUserPassword({
        body: { userId: input.userId, newPassword: input.newPassword },
        headers: ctx.headers,
      })
    ),
});
